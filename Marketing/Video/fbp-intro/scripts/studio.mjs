// Opens the HyperFrames preview studio (in your browser) with the current video, the recorded voice and the mixed sound.
//   node scripts/studio.mjs [--video file] [--format wide|square|tall]
// Without a recorded voice the preview uses estimated timings and plays no narration. Run `npm run voice -- --offline` first for placeholders.
import {parseArgs} from './lib/args.mjs';
import {loadVideo, runHyperframes} from './lib/project.mjs';
import {bundleFilm, copyMedia, FORMATS, PREVIEW, writePage} from './lib/film.mjs';
import {loadTimeline, writeProps} from './lib/timeline-loader.mjs';
import {mixSoundtrack} from './mix.mjs';
import {prepareBrandAssets} from './lib/brand-assets.mjs';

try {
  const {flags} = parseArgs();
  const {video, warnings} = loadVideo(flags.video);
  warnings.forEach((w) => console.warn(`warning: ${w}`));
  await prepareBrandAssets(video);
  const {vo, assets} = writeProps(video);
  if (vo.lines.every((l) => !l)) console.log('No recorded voice yet: the preview uses estimated timings and plays no narration.');
  await mixSoundtrack(video);
  const {buildPlan} = await loadTimeline();
  const format = typeof flags.format === 'string' && FORMATS[flags.format] ? flags.format : 'wide';
  await bundleFilm(PREVIEW);
  copyMedia({withAudio: true, dir: PREVIEW});
  writePage('index', {props: {video, vo, assets, captions: video.captions?.enabled !== false}, format, frames: buildPlan(video, vo).total, audio: true, dir: PREVIEW});
  await runHyperframes(['preview', PREVIEW, '--foreground'], {stdio: 'inherit'});
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
