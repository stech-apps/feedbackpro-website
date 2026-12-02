// Builds the film pages HyperFrames captures: out/film/<name>.html for each format, the bundled drawing code
// (out/film/film.js) and a copy of the project's media, so the page only loads files from its own folder.
import {build} from 'esbuild';
import {cpSync, existsSync, rmSync, writeFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {ensureDir, OUT, PUBLIC, ROOT} from './project.mjs';

export const FILM = join(OUT, 'film');
/** The preview studio gets its own folder with a single index.html, so it never sees the build's other pages. */
export const PREVIEW = join(OUT, 'preview');

export const FORMATS = {
  wide: {width: 1920, height: 1080},
  square: {width: 1080, height: 1080},
  tall: {width: 1080, height: 1920},
};

const DEFAULT_BG = {light: '#F7F8FC', dark: '#0E1220'};

/** Bundles src/film.tsx (React and the scenes) into one script for the film pages. */
export async function bundleFilm(dir = FILM) {
  ensureDir(dir);
  await build({
    entryPoints: [join(ROOT, 'src', 'film.tsx')], bundle: true, platform: 'browser', format: 'iife', target: 'chrome120',
    outfile: join(dir, 'film.js'), jsx: 'automatic', minify: true, legalComments: 'none', logLevel: 'error',
    define: {'process.env.NODE_ENV': '"production"'},
  });
}

/** Copies the media the video uses next to the pages (fonts, logos, screenshots and clips). */
export function copyMedia({withAudio = false, dir = FILM} = {}) {
  const dest = join(dir, 'public');
  rmSync(dest, {recursive: true, force: true});
  if (existsSync(join(PUBLIC, 'media'))) cpSync(join(PUBLIC, 'media'), join(dest, 'media'), {recursive: true});
  if (withAudio && existsSync(join(OUT, 'mix.wav'))) { ensureDir(dest); cpSync(join(OUT, 'mix.wav'), join(dest, 'mix.wav')); }
}

const escapeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

/**
 * Writes one film page. `frames` is the length in frames (30 fps); `audio` adds the mixed soundtrack
 * for the preview studio only (the build adds sound in the final encode instead).
 */
export function writePage(name, {props, kind = 'video', format = 'wide', frames, audio = false, dir = FILM}) {
  const {width, height} = FORMATS[format];
  const seconds = (frames / 30).toFixed(4);
  const brand = props.video.brand;
  const bg = brand.colors?.bg ?? DEFAULT_BG[brand.mode === 'dark' ? 'dark' : 'light'];
  const lang = props.video.voice?.language ?? 'en';
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${name}</title>
<style>
  html, body { margin: 0; padding: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: ${bg}; }
  #root, #stage { position: absolute; left: 0; top: 0; width: ${width}px; height: ${height}px; overflow: hidden; }
</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="${width}" data-height="${height}" data-fps="30" data-start="0" data-duration="${seconds}">
  <div id="stage" class="clip" data-start="0" data-duration="${seconds}"></div>
${audio ? `  <audio id="soundtrack" src="public/mix.wav" data-start="0" data-duration="${seconds}" data-volume="1"></audio>\n` : ''}</div>
<script type="application/json" id="bvk-props">${escapeJson({props, kind, width, height})}</script>
<script src="film.js"></script>
</body>
</html>
`;
  const file = join(dir, `${name}.html`);
  writeFileSync(file, html);
  return relative(dir, file);
}
