// Writes the captions as .srt and .vtt files (for platforms that take a caption file instead of burned-in text).
//   node scripts/captions.mjs [--video file]
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {isMain, parseArgs} from './lib/args.mjs';
import {ensureDir, FINAL, loadVideo, outputName} from './lib/project.mjs';
import {loadTimeline, readState} from './lib/timeline-loader.mjs';

const stamp = (frames, fps, sep) => {
  const ms = Math.round((frames / fps) * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}${sep}${p(ms % 1000, 3)}`;
};

export async function writeCaptions(video) {
  const {buildPlan, buildCaptions, FPS} = await loadTimeline();
  const plan = buildPlan(video, readState().vo);
  const chunks = buildCaptions(plan, video.captions?.maxWordsWide ?? 8);
  const text = (c) => c.words.map((w) => w.text).join(' ');
  const srt = chunks.map((c, i) => `${i + 1}\n${stamp(c.from, FPS, ',')} --> ${stamp(c.to, FPS, ',')}\n${text(c)}\n`).join('\n');
  const vtt = `WEBVTT\n\n${chunks.map((c) => `${stamp(c.from, FPS, '.')} --> ${stamp(c.to, FPS, '.')}\n${text(c)}\n`).join('\n')}`;
  ensureDir(FINAL);
  const base = join(FINAL, `${outputName(video)}.${video.voice?.language ?? 'en'}`);
  writeFileSync(`${base}.srt`, srt);
  writeFileSync(`${base}.vtt`, vtt);
  return {count: chunks.length, files: [`${base}.srt`, `${base}.vtt`]};
}

if (isMain(import.meta.url)) {
  try {
    const {video} = loadVideo(parseArgs().flags.video);
    const {count, files} = await writeCaptions(video);
    console.log(`${count} captions -> ${files.join(', ')}`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
