// Loads src/node.ts (the timing, caption and sound plans) into Node (bundled with esbuild) so the scripts use exactly the timing the video uses,
// and reads back what the voice and sound steps recorded.
import {build} from 'esbuild';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ensureDir, OUT, PUBLIC, readJson, ROOT, writeJson} from './project.mjs';

export async function loadTimeline() {
  ensureDir(OUT);
  const outfile = join(OUT, '.timeline.mjs');
  await build({entryPoints: [join(ROOT, 'src', 'node.ts')], bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'error'});
  return import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
}

/** The voice and audio files recorded by the last run, checked against what is on disk. */
export function readState() {
  const vo = existsSync(join(OUT, 'vo.json')) ? readJson(join(OUT, 'vo.json')) : {lines: []};
  const assets = existsSync(join(OUT, 'assets.json')) ? readJson(join(OUT, 'assets.json')) : {};
  const there = (rel) => !!rel && existsSync(join(PUBLIC, rel));
  vo.lines = vo.lines.map((l) => (l && there(l.file) ? l : null));
  return {
    vo,
    assets: {
      music: there(assets.music) ? assets.music : null,
      sfx: Object.fromEntries(Object.entries(assets.sfx ?? {}).filter(([, v]) => there(v))),
    },
  };
}

export function writeProps(video, {captions = true} = {}) {
  const {vo, assets} = readState();
  const file = join(OUT, '.props.json');
  writeJson(file, {video, vo, assets, captions});
  return {file, vo, assets};
}
