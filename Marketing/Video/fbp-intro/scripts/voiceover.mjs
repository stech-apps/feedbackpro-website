// Narration with ElevenLabs: one clip per narration line, with word timings for captions and reveals.
//   node scripts/voiceover.mjs [--video file] [--env file] [--offline] [--force] [--yes]
//   node scripts/voiceover.mjs --test        checks the key and voice with a few characters
// Finished lines are cached by their text and voice settings, so a re-run only pays for what changed.
import {existsSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {estimateLine} from '../src/shared/estimate.mjs';
import {isRtl, narrationLines} from '../src/shared/words.mjs';
import {isMain, parseArgs} from './lib/args.mjs';
import {cleanVoice, writeWav} from './lib/audio.mjs';
import {ApiError, config, post, requireKey} from './lib/eleven.mjs';
import {ensureDir, ffprobeDuration, loadVideo, OUT, placeholderAudio, PUBLIC, readJson, readVideo, sha, writeJson} from './lib/project.mjs';

export const DEFAULT_VOICE = '21m00Tcm4TlvDq8ikWAM';
export const DEFAULT_MODEL = 'eleven_multilingual_v2';

// Settings for clean, professional narration. Sent with every request so the result does not depend on
// whatever settings are stored with the voice in the ElevenLabs account. video.json voice.* overrides them.
export const NARRATION = {stability: 0.5, similarityBoost: 0.75, style: 0, speed: 1.0, speakerBoost: true};

export const voiceSettings = (video) => {
  const v = video.voice ?? {};
  return {
    voiceId: v.voiceId ?? DEFAULT_VOICE, modelId: v.modelId ?? DEFAULT_MODEL, outputFormat: v.outputFormat ?? 'mp3_44100_128', seed: v.seed ?? 4242,
    language: v.language,
    stability: v.stability ?? NARRATION.stability, similarityBoost: v.similarityBoost ?? NARRATION.similarityBoost, style: v.style ?? NARRATION.style,
    speed: v.speed ?? NARRATION.speed, speakerBoost: v.speakerBoost ?? NARRATION.speakerBoost,
  };
};

const SENTENCE_END = /[.!?…۔؟。！？](["'”’)\]]*)$/u;

/**
 * The text sent to ElevenLabs for one line. Every clip is a separate sentence followed by a pause, so it must end
 * like one: a line without closing punctuation gets a full stop (the Urdu full stop for Urdu), and a trailing
 * comma, colon, semicolon or dash becomes one. Without it the voice can stop on a rising, unfinished tone.
 */
export function spokenText(text, language) {
  const t = String(text).trim().replace(/\s+/g, ' ');
  if (!t || SENTENCE_END.test(t)) return t;
  const stop = language === 'ur' || (isRtl(t) && language !== 'ar' && language !== 'he') ? '۔' : '.';
  return t.replace(/[\s,;:،؛\-–—]+$/u, '') + stop;
}

/** What a run would do: every narration line, its cache key and whether it still needs generating. */
export function planVoice(video, {offline = false} = {}) {
  const s = voiceSettings(video);
  const dir = offline ? 'audio/offline' : 'audio';
  return narrationLines(video).map((line) => {
    const spoken = spokenText(line.say, s.language);
    const key = sha([spoken, s.voiceId, s.modelId, s.outputFormat, s.seed, s.stability, s.similarityBoost, s.style, s.speed, s.speakerBoost, offline ? 'offline' : 'live'].join('|'));
    const file = `${dir}/vo-${key}.mp3`;
    return {text: line.say, spoken, scene: line.scene, key, file, cached: existsSync(join(PUBLIC, file)) && existsSync(join(PUBLIC, `${dir}/vo-${key}.json`))};
  });
}

/** Characters of narration that would be sent to ElevenLabs. */
export const charactersToGenerate = (video, opts) => planVoice(video, opts).filter((l) => !l.cached).reduce((n, l) => n + l.spoken.length, 0);

function groupWords(alignment) {
  const words = [];
  let cur = null;
  alignment.characters.forEach((ch, k) => {
    if (/\s/.test(ch)) { if (cur) { words.push(cur); cur = null; } return; }
    if (!cur) cur = {text: '', start: alignment.character_start_times_seconds[k], end: 0};
    cur.text += ch;
    cur.end = alignment.character_end_times_seconds[k];
  });
  if (cur) words.push(cur);
  return words;
}

async function synthesize(cfg, s, lines, i, file, state) {
  const body = {
    text: lines[i].spoken, model_id: s.modelId, seed: s.seed,
    voice_settings: {stability: s.stability, similarity_boost: s.similarityBoost, style: s.style, speed: s.speed, use_speaker_boost: s.speakerBoost},
  };
  // Context for a natural flow between lines. The next line is only given when it is in the same scene:
  // after a scene's last line comes a pause and a new picture, so the voice must finish, not lead on.
  if (state.stitch) {
    if (lines[i - 1]) body.previous_text = lines[i - 1].spoken;
    if (lines[i + 1] && lines[i + 1].scene === lines[i].scene) body.next_text = lines[i + 1].spoken;
  }
  const url = `/v1/text-to-speech/${encodeURIComponent(s.voiceId)}/with-timestamps?output_format=${s.outputFormat}`;
  let res;
  try {
    res = await post(cfg, url, body);
  } catch (e) {
    // Some models (eleven_v3) do not take request stitching; retry once without it and stop asking for the rest of the run.
    if (!state.stitch || !(e instanceof ApiError) || e.status !== 400) throw e;
    state.stitch = false;
    delete body.previous_text; delete body.next_text;
    res = await post(cfg, url, body);
  }
  const json = await res.json();
  writeFileSync(file, Buffer.from(json.audio_base64, 'base64'));
  const alignment = json.alignment ?? json.normalized_alignment;
  const words = alignment ? groupWords(alignment) : [];
  return words.length ? words : null;
}

/** Generates (or reuses) every line, writes out/vo.json and returns it. */
export async function generateVoice(video, {offline = false, force = false, tone = false, flags = {}, log = console.log} = {}) {
  const s = voiceSettings(video);
  const plan = planVoice(video, {offline});
  const cfg = offline ? null : config(flags);
  if (!offline) requireKey(cfg);
  ensureDir(join(PUBLIC, offline ? 'audio/offline' : 'audio'));

  const lines = [];
  const state = {stitch: true};
  for (const [i, item] of plan.entries()) {
    const file = join(PUBLIC, item.file);
    const sidecar = join(PUBLIC, item.file.replace(/\.mp3$/, '.json'));
    let data;
    if (item.cached && !force) {
      data = readJson(sidecar);
      log(`line ${i + 1}: cached`);
    } else if (offline) {
      const est = estimateLine(item.text);
      placeholderAudio(file, est.duration, tone);
      data = {duration: est.duration, speechEnd: est.speechEnd, words: est.words};
      log(`line ${i + 1}: offline placeholder, ${est.duration.toFixed(2)} s`);
    } else {
      const words = await synthesize(cfg, s, plan, i, file, state);
      const duration = ffprobeDuration(file);
      const est = estimateLine(item.text);
      const scale = duration / est.duration; // stretch the estimate over the real clip when the API sent no timings
      const timed = words ?? est.words.map((w) => ({...w, start: w.start * scale, end: w.end * scale}));
      data = {duration, speechEnd: timed.at(-1)?.end ?? 0, words: timed};
      log(`line ${i + 1}: ${duration.toFixed(2)} s, ${timed.length} words${words ? '' : ' (no timings from the API, estimated)'}`);
    }
    writeJson(sidecar, {text: item.text, ...data});
    let used = item.file;
    if (!offline) {
      // Cut stray sounds ElevenLabs sometimes leaves around a line (a hiss or an "s" after a pause), every run,
      // so cached lines are cleaned too. The recording from ElevenLabs is kept as it is; the clean copy is a WAV.
      const clean = cleanVoice(file, data.words);
      used = item.file.replace(/\.mp3$/, '.clean.wav');
      writeWav(join(PUBLIC, used), clean.samples, 1);
      const words = data.words.map((w) => ({...w, start: Math.max(0, w.start - clean.offset), end: Math.min(clean.speechEnd, Math.max(0, w.end - clean.offset))}));
      data = {duration: clean.duration, speechEnd: Math.min(clean.speechEnd, words.at(-1)?.end ?? clean.speechEnd), words};
      clean.notes.forEach((n) => log(`line ${i + 1}: ${n}`));
    }
    lines.push({text: item.text, key: item.key, file: used, ...data});
  }
  const vo = {offline, voice: {id: s.voiceId, model: s.modelId}, lines};
  writeJson(join(OUT, 'vo.json'), vo);
  return vo;
}

export const spendNotice = (chars) =>
  `This will send about ${chars} characters of narration to ElevenLabs (billed per character against your plan).`;

async function voiceTest(video, flags) {
  const cfg = config(flags);
  requireKey(cfg);
  const s = voiceSettings(video);
  const res = await post(cfg, `/v1/text-to-speech/${encodeURIComponent(s.voiceId)}?output_format=mp3_22050_32`, {text: 'Voice check.', model_id: s.modelId,
    voice_settings: {stability: s.stability, similarity_boost: s.similarityBoost, style: s.style, speed: s.speed, use_speaker_boost: s.speakerBoost}});
  const bytes = (await res.arrayBuffer()).byteLength;
  console.log(`OK: voice ${s.voiceId} with model ${s.modelId} answered (${bytes} bytes). Spent 12 characters.`);
}

if (isMain(import.meta.url)) {
  const {flags} = parseArgs();
  try {
    if (flags.test) {
      let video = {};
      try { video = readVideo(flags.video).video; } catch { /* the test works without a video file */ }
      await voiceTest(video, flags);
    } else {
      const {video, warnings} = loadVideo(flags.video);
      warnings.forEach((w) => console.warn(`warning: ${w}`));
      if (!flags.offline && !flags.yes) {
        const chars = charactersToGenerate(video, {});
        console.log(`${spendNotice(chars)}\nNothing was sent. Run again with --yes to go ahead, or --offline for a free trial run.`);
        process.exit(chars === 0 ? 0 : 2);
      }
      const vo = await generateVoice(video, {offline: !!flags.offline, force: !!flags.force, tone: !!flags.tone, flags});
      console.log(`${vo.lines.length} lines ready in out/vo.json${vo.offline ? ' (OFFLINE placeholders: no real voice)' : ''}.`);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
