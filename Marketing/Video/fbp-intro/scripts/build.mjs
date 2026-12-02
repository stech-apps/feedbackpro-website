// One command from video.json to finished files in out/final/:
//   voice -> sound -> mix -> render every format (HyperFrames) -> captions -> thumbnail -> loudness and final encode.
//
//   npm run build -- --video ../examples/launch.json --offline     free trial run: silent placeholders, no network
//   npm run build -- --yes                                         the real build (spends ElevenLabs credits)
//   npm run build -- --yes --only wide                             only one cut, to approve before making the rest
//   npm run build -- --yes --only square,wide-clean                the other cuts later (voice and sound are reused, no new credits)
//
// Flags: --video <file>  --env <file>  --offline  --yes  --no-music  --no-sfx  --no-render  --force  --tone  --draft (faster, lower quality render)
//        --only <cuts>  comma-separated: wide, wide-clean (no burned-in captions), square, tall. Default: every cut in video.formats.
import {existsSync, readdirSync, rmSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {isMain, parseArgs} from './lib/args.mjs';
import {ffmpeg, ffprobeDuration, FINAL, loadVideo, OUT, outputName, runHyperframes} from './lib/project.mjs';
import {bundleFilm, copyMedia, FILM, writePage} from './lib/film.mjs';
import {loadTimeline, writeProps} from './lib/timeline-loader.mjs';
import {mixSoundtrack} from './mix.mjs';
import {prepareBrandAssets} from './lib/brand-assets.mjs';
import {writeCaptions} from './captions.mjs';
import {finalize} from './finalize.mjs';
import {generateSound, planSound, videoSeconds} from './sfx.mjs';
import {charactersToGenerate, generateVoice, spendNotice} from './voiceover.mjs';

/** The cuts to render: --only (a comma-separated list) or every cut the video asks for. */
export function selectCuts(only, all, captionsOn) {
  if (!only) return all;
  const known = ['wide', 'wide-clean', 'square', 'tall'];
  const list = String(only).split(',').map((c) => c.trim()).filter(Boolean);
  for (const c of list) if (!known.includes(c)) throw new Error(`--only: unknown cut "${c}" (use ${known.join(', ')}).`);
  if (list.includes('wide-clean') && !captionsOn) throw new Error('--only: wide-clean is the copy without burned-in captions; captions are off, so wide is already caption-free.');
  if (list.length === 0) throw new Error('--only needs at least one cut, such as --only wide');
  return known.filter((c) => list.includes(c));
}

const step = (n, total, text) => console.log(`\n[${n}/${total}] ${text}`);

async function main() {
  const {flags} = parseArgs();
  const offline = !!flags.offline;
  const {video, warnings} = loadVideo(flags.video);
  warnings.forEach((w) => console.warn(`warning: ${w}`));
  await prepareBrandAssets(video);
  // Check --only before anything is sent or spent.
  {
    const f = video.formats ?? ['wide', 'square'];
    const cap = video.captions?.enabled !== false;
    selectCuts(flags.only, [...(f.includes('wide') ? ['wide'] : []), ...(f.includes('wide') && cap ? ['wide-clean'] : []), ...(f.includes('square') ? ['square'] : []), ...(f.includes('tall') ? ['tall'] : [])], cap);
  }
  const noMusic = !!flags['no-music'];
  const noSfx = !!flags['no-sfx'];

  if (!offline) {
    const chars = charactersToGenerate(video, {});
    const sound = planSound(video, {offline: false, noMusic, noSfx, videoSeconds: await videoSeconds(video)});
    console.log(spendNotice(chars));
    console.log(`${sound.newEffects.length} sound effect(s) and ${sound.newMusic ? `${sound.music.seconds} s of music` : 'no music'} will also be requested (these count against your plan's usage). Lines and sounds already made are reused.`);
    if (!flags.yes) {
      console.log('Nothing was sent. Run again with --yes to go ahead, or --offline for a free trial run.');
      process.exit(2);
    }
  }

  const total = flags['no-render'] ? 3 : 7;
  step(1, total, offline ? 'Voice (offline placeholders: no real voice)' : 'Voice (ElevenLabs)');
  await generateVoice(video, {offline, force: !!flags.force, tone: !!flags.tone, flags});

  step(2, total, offline ? 'Sound (offline placeholders)' : 'Music and sound effects (ElevenLabs)');
  const seconds = await videoSeconds(video);
  console.log(`video length ${seconds.toFixed(1)} s`);
  await generateSound(video, {offline, noMusic, noSfx, force: !!flags.force, tone: !!flags.tone, flags, videoSeconds: seconds});

  step(3, total, 'Mixing the soundtrack and preparing the film pages');
  const mix = await mixSoundtrack(video);
  console.log(`${mix.voices} voice line(s), ${mix.effects} effect(s)${mix.music ? ', music' : ''}`);
  const {vo, assets} = writeProps(video);
  if (flags['no-render']) { console.log('Stopped before rendering (--no-render).'); return; }

  const {buildPlan} = await loadTimeline();
  const frames = buildPlan(video, vo).total;
  await bundleFilm();
  copyMedia();
  const formats = video.formats ?? ['wide', 'square'];
  const captionsOn = video.captions?.enabled !== false;
  const all = [...(formats.includes('wide') ? ['wide'] : []), ...(formats.includes('wide') && captionsOn ? ['wide-clean'] : []),
    ...(formats.includes('square') ? ['square'] : []), ...(formats.includes('tall') ? ['tall'] : [])];
  const wanted = selectCuts(flags.only, all, captionsOn);
  const props = (captions) => ({video, vo, assets, captions});
  const CUTS = {
    'wide': ['Wide', 'wide', captionsOn, 'raw-wide.mp4'],
    'wide-clean': ['WideClean', 'wide', false, 'raw-wide-clean.mp4'],
    'square': ['Square', 'square', captionsOn, 'raw-square.mp4'],
    'tall': ['Tall', 'tall', captionsOn, 'raw-tall.mp4'],
  };
  const jobs = wanted.map((cut) => {
    const [id, format, captions, out] = CUTS[cut];
    return [id, writePage(cut, {props: props(captions), format, frames}), out];
  });
  const thumbPage = writePage('thumbnail', {props: props(false), kind: 'thumbnail', format: 'wide', frames: 3});
  for (const f of existsSync(OUT) ? readdirSync(OUT) : []) if (/^raw-.*\.mp4$/.test(f)) rmSync(join(OUT, f));

  step(4, total, `Rendering ${jobs.map(([id]) => id).join(', ')} with HyperFrames`);
  const quality = flags.draft ? ['-q', 'draft'] : ['--crf', '12'];
  for (const [id, page, out] of jobs) {
    await runHyperframes(['render', FILM, '-c', page, '-o', join(OUT, out), '--fps', '30', ...quality, '--no-best-effort'], {label: id});
  }

  step(5, total, captionsOn ? 'Subtitle files and thumbnail' : 'Thumbnail (subtitles are off)');
  const caps = captionsOn ? await writeCaptions(video) : {count: 0, files: []};
  if (captionsOn) console.log(`${caps.count} captions`);
  const thumbVideo = join(OUT, 'raw-thumbnail.mp4');
  await runHyperframes(['render', FILM, '-c', thumbPage, '-o', thumbVideo, '--fps', '30', '--crf', '8', '--no-best-effort'], {label: 'Thumbnail'});
  ffmpeg(['-y', '-i', thumbVideo, '-frames:v', '1', join(OUT, 'thumbnail.png')]);
  rmSync(thumbVideo, {force: true});

  step(6, total, 'Loudness and final encode');
  const files = finalize(video);

  step(7, total, 'Done');
  const made = [...files, ...caps.files];
  for (const f of made) {
    const size = (statSync(f).size / 1e6).toFixed(1);
    const length = f.endsWith('.mp4') ? `, ${ffprobeDuration(f).toFixed(1)} s` : '';
    console.log(`  ${f}  (${size} MB${length})`);
  }
  const suffix = {'wide': '-1080p.mp4', 'wide-clean': '-1080p-NoCaptions.mp4', 'square': '-Square.mp4', 'tall': '-Tall.mp4'};
  const left = all.filter((c) => !existsSync(join(FINAL, `${outputName(video)}${suffix[c]}`)));
  if (left.length) console.log(`\nMade: ${wanted.join(', ')}. Still to make: ${left.join(', ')}. Once this is approved: npm run build -- --only ${left.join(',')}${offline ? ' --offline' : ' --yes'}   (voice and sound are reused)`);
  else if (flags.only) console.log('\nEvery size in video.formats is now made.');
  if (offline) console.log('\nThese files were made OFFLINE: the audio is silent placeholder sound, not a real voice. Run again without --offline (and with --yes) for the real build.');
}

if (isMain(import.meta.url)) {
  main().catch((e) => { console.error(`\n${e.message}`); process.exit(1); });
}
