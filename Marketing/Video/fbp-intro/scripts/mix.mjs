// Mixes the soundtrack into out/mix.wav: every voice line at its moment, the music bed dipping under the voice,
// and the sound effects. Sample-exact, done in Node with ffmpeg only decoding the files.
//   node scripts/mix.mjs [--video file]
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {isMain, parseArgs} from './lib/args.mjs';
import {decode, RATE, writeWav} from './lib/audio.mjs';
import {loadVideo, OUT, PUBLIC} from './lib/project.mjs';
import {loadTimeline, readState} from './lib/timeline-loader.mjs';

const CHANNELS = 2;

export async function mixSoundtrack(video) {
  const {buildPlan, buildEffects, musicVolume, voiceClips, MUSIC_START, FPS} = await loadTimeline();
  const {vo, assets} = readState();
  const plan = buildPlan(video, vo);
  const frames = plan.total;
  const length = Math.round((frames / FPS) * RATE);
  const out = new Float32Array(length * CHANNELS);
  const at = (frame) => Math.round((frame / FPS) * RATE);
  const cache = new Map();
  const load = (rel) => {
    if (!cache.has(rel)) {
      const path = join(PUBLIC, rel);
      cache.set(rel, existsSync(path) ? decode(path) : null);
    }
    return cache.get(rel);
  };

  /** Adds a clip starting at `startFrame`, for at most `maxFrames`, with a gain per output frame. */
  const add = (rel, startFrame, maxFrames, gain) => {
    const src = load(rel);
    if (!src) return 0;
    const start = at(startFrame);
    const n = Math.min(src.length / CHANNELS, at(maxFrames), length - start);
    for (let i = 0; i < n; i++) {
      const g = typeof gain === 'number' ? gain : gain(Math.floor(((start + i) / RATE) * FPS));
      if (g === 0) continue;
      for (let c = 0; c < CHANNELS; c++) out[(start + i) * CHANNELS + c] += src[i * CHANNELS + c] * g;
    }
    return 1;
  };

  let voices = 0;
  for (const v of voiceClips(plan)) voices += add(v.file, v.at, v.frames, 1);
  let effects = 0;
  for (const fx of buildEffects(plan, assets)) effects += add(fx.file, fx.at, 60, fx.volume);
  let music = 0;
  if (assets.music) {
    const gains = new Float32Array(frames + 1).map((_, f) => musicVolume(plan, f));
    music = add(assets.music, MUSIC_START, frames, (f) => gains[Math.min(frames, f)]);
  }

  const file = join(OUT, 'mix.wav');
  writeWav(file, out, CHANNELS);
  return {file, seconds: frames / FPS, voices, effects, music: !!music};
}

if (isMain(import.meta.url)) {
  try {
    const {video} = loadVideo(parseArgs().flags.video);
    const r = await mixSoundtrack(video);
    console.log(`Mixed ${r.voices} voice line(s), ${r.effects} effect(s)${r.music ? ' and music' : ''} -> ${r.file} (${r.seconds.toFixed(1)} s)`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
