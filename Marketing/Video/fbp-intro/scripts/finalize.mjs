// Final encode: the silent render from HyperFrames plus the mixed soundtrack (out/mix.wav), with two-pass loudness normalisation to -14 LUFS / -1.5 dBTP (the social video standard),
// video re-encoded to standard yuv420p H.264 at 30 fps, AAC 48 kHz.
//   node scripts/finalize.mjs [--video file]
import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {isMain, parseArgs} from './lib/args.mjs';
import {ensureDir, FINAL, loadVideo, OUT, outputName} from './lib/project.mjs';

const TARGET = 'I=-14:TP=-1.5:LRA=11';

const run = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', ...args], {encoding: 'utf8'});
  if (r.error) throw new Error(`ffmpeg could not be started (${r.error.message}). Run npm run doctor.`);
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.slice(-800)}`);
  return r.stderr;
};

/** Which raw renders exist and what they are called when finished. */
export const jobs = (video) => {
  const name = outputName(video);
  return [
    ['raw-wide.mp4', `${name}-1080p.mp4`],
    ['raw-wide-clean.mp4', `${name}-1080p-NoCaptions.mp4`],
    ['raw-square.mp4', `${name}-Square.mp4`],
    ['raw-tall.mp4', `${name}-Tall.mp4`],
  ].filter(([raw]) => existsSync(join(OUT, raw)));
};

export function finalize(video, log = console.log) {
  ensureDir(FINAL);
  const done = [];
  const audio = join(OUT, 'mix.wav');
  if (!existsSync(audio)) throw new Error('No soundtrack found (out/mix.wav). Run npm run build first.');
  const measure = run(['-i', audio, '-af', `loudnorm=${TARGET}:print_format=json`, '-f', 'null', '-']);
  const m = JSON.parse(measure.slice(measure.lastIndexOf('{'), measure.lastIndexOf('}') + 1));
  // Real narration is never this quiet. Placeholder audio from --offline is left alone instead of boosting its noise floor.
  const silent = !Number.isFinite(Number(m.input_i)) || Number(m.input_i) < -45;
  const filter = silent
    ? 'anull'
    : `loudnorm=${TARGET}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  for (const [raw, finalName] of jobs(video)) {
    const input = join(OUT, raw);
    const output = join(FINAL, finalName);
    run(['-y', '-i', input, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-shortest',
      '-vf', 'scale=in_range=full:out_range=tv', '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-level', '4.1',
      '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-af', filter, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', output]);
    const check = run(['-i', output, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']);
    const summary = check.slice(check.lastIndexOf('Summary'));
    const lufs = /I:\s+(-?[\d.]+|-inf) LUFS/.exec(summary)?.[1];
    const peak = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary)?.[1];
    log(`${finalName}: ${silent ? 'silent placeholder audio, not normalised' : `${m.input_i} -> ${lufs} LUFS`}, true peak ${peak} dBFS`);
    done.push(output);
  }
  const thumb = join(OUT, 'thumbnail.png');
  if (existsSync(thumb)) { copyFileSync(thumb, join(FINAL, `${outputName(video)}-Thumbnail.png`)); done.push(join(FINAL, `${outputName(video)}-Thumbnail.png`)); }
  return done;
}

if (isMain(import.meta.url)) {
  try {
    const {video} = loadVideo(parseArgs().flags.video);
    const files = finalize(video);
    if (files.length === 0) throw new Error('No raw renders found in out/. Run npm run build first.');
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
