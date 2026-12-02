// Music bed and sound effects with ElevenLabs.
//   node scripts/sfx.mjs [--video file] [--env file] [--offline] [--no-music] [--no-sfx] [--force] [--yes]
// Needs out/vo.json from the voice step so the music can be cut to the length of the video.
// Files that already exist are kept; --force makes them again.
import {existsSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {isMain, parseArgs} from './lib/args.mjs';
import {config, post, requireKey} from './lib/eleven.mjs';
import {ensureDir, loadVideo, OUT, placeholderAudio, PUBLIC, sha, writeJson} from './lib/project.mjs';
import {loadTimeline, readState} from './lib/timeline-loader.mjs';

export const EFFECTS = {
  whoosh: ['smooth airy cinematic whoosh transition, soft and modern, short', 1.0],
  pop: ['soft cute bubble pop, user interface, short and light', 0.5],
  click: ['soft clean mouse click, single click, close and crisp', 0.5],
  sparkle: ['gentle magical sparkle shimmer, soft bells, short and delicate', 1.4],
};

export const DEFAULT_MUSIC = 'Warm, modern, optimistic instrumental for a polished software product video. Soft plucked synth arpeggio, felt piano, airy pads, light claps and a gentle kick, subtle bass. Clean, minimal and friendly, 100 BPM, major key. Starts softly, builds gently through the middle and ends with a calm resolved final chord. No vocals.';

/** The music is cut in steps of 5 s (so small timing changes reuse the same file) and kept within the API's limits. */
export const musicSeconds = (videoSeconds) => Math.min(300, Math.max(10, Math.ceil((videoSeconds + 1) / 5) * 5));

export function planSound(video, {offline = false, noMusic = false, noSfx = false, videoSeconds}) {
  const dir = offline ? 'audio/offline' : 'audio';
  const wantSfx = !noSfx && video.sfx?.enabled !== false;
  const wantMusic = !noMusic && video.music?.enabled !== false;
  const prompt = video.music?.prompt ?? DEFAULT_MUSIC;
  const seconds = musicSeconds(videoSeconds);
  const only = video.sfx?.only;
  const effects = wantSfx ? Object.keys(EFFECTS).filter((n) => !only || only.includes(n)).map((name) => ({name, file: `${dir}/sfx-${name}.mp3`})) : [];
  const local = video.music?.file;
  if (wantMusic && local) return {effects, music: {local: true, seconds, file: `media/${local}`}, newEffects: effects.filter((e) => !existsSync(join(PUBLIC, e.file))).map((e) => e.name), newMusic: false};
  const music = wantMusic ? {prompt, seconds, file: `${dir}/music-${sha(`${prompt}|${seconds}|${offline}`, 10)}.mp3`} : null;
  const missing = (f) => !existsSync(join(PUBLIC, f));
  return {effects, music, newEffects: effects.filter((e) => missing(e.file)).map((e) => e.name), newMusic: !!music && missing(music.file)};
}

export async function generateSound(video, {offline = false, noMusic = false, noSfx = false, force = false, tone = false, flags = {}, videoSeconds, log = console.log}) {
  const plan = planSound(video, {offline, noMusic, noSfx, videoSeconds});
  const cfg = offline ? null : config(flags);
  if (!offline && (plan.newEffects.length || plan.newMusic || force)) requireKey(cfg);
  ensureDir(join(PUBLIC, offline ? 'audio/offline' : 'audio'));

  const assets = {offline, music: null, sfx: {}};
  for (const e of plan.effects) {
    const path = join(PUBLIC, e.file);
    if (force || !existsSync(path)) {
      const [text, seconds] = EFFECTS[e.name];
      if (offline) placeholderAudio(path, seconds, tone);
      else {
        const res = await post(cfg, '/v1/sound-generation?output_format=mp3_44100_128', {text, duration_seconds: seconds, prompt_influence: 0.6});
        writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      }
      log(`sfx ${e.name}${offline ? ' (offline placeholder)' : ''}`);
    }
    assets.sfx[e.name] = e.file;
  }
  if (plan.music) {
    const path = join(PUBLIC, plan.music.file);
    if (!plan.music.local && (force || !existsSync(path))) {
      if (offline) placeholderAudio(path, plan.music.seconds, tone);
      else {
        const res = await post(cfg, '/v1/music?output_format=mp3_44100_128', {prompt: plan.music.prompt, music_length_ms: plan.music.seconds * 1000, force_instrumental: true});
        writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      }
      log(`music ${plan.music.seconds} s${offline ? ' (offline placeholder)' : ''}`);
    }
    assets.music = plan.music.file;
  }
  writeJson(join(OUT, 'assets.json'), assets);
  return assets;
}

/** Length of the video in seconds from the recorded voice (or estimated timings when there is none yet). */
export async function videoSeconds(video) {
  const {buildPlan, FPS} = await loadTimeline();
  return buildPlan(video, readState().vo).total / FPS;
}

if (isMain(import.meta.url)) {
  const {flags} = parseArgs();
  try {
    const {video} = loadVideo(flags.video);
    const seconds = await videoSeconds(video);
    const opts = {offline: !!flags.offline, noMusic: !!flags['no-music'], noSfx: !!flags['no-sfx'], videoSeconds: seconds};
    const plan = planSound(video, opts);
    if (!flags.offline && !flags.yes && (plan.newEffects.length || plan.newMusic)) {
      console.log(`This will ask ElevenLabs for ${plan.newEffects.length} sound effect(s)${plan.newMusic ? ` and ${plan.music.seconds} s of music` : ''} (these count against your plan's usage).\nNothing was sent. Run again with --yes to go ahead, or --offline for a free trial run.`);
      process.exit(2);
    }
    const assets = await generateSound(video, {...opts, force: !!flags.force, tone: !!flags.tone, flags});
    console.log(`Sound ready (${Object.keys(assets.sfx).length} effects${assets.music ? ', music' : ''})${assets.offline ? ' (OFFLINE placeholders: silent)' : ''}.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
