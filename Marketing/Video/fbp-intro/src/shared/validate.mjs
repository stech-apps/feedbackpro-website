// Checks a video.json and says what is wrong in plain words. Used by `npm run validate`, the build and the studio.
import {existsSync} from 'node:fs';
import {extname, isAbsolute, join} from 'node:path';
import {ICON_NAMES} from './icons.mjs';
import {asList, narrationLines, norm, parseCue, splitWords} from './words.mjs';
import {WORDS_PER_SECOND} from './estimate.mjs';

export const SCENE_TYPES = ['title', 'bullets', 'media', 'stats', 'steps', 'quote', 'cta', 'hook', 'reveal', 'screen', 'devices', 'logos'];
export const TRANSITIONS = ['none', 'ripple', 'zoom', 'slideUp', 'slideLeft'];
export const FORMATS = ['wide', 'square', 'tall'];
export const SAMPLES = ['dashboard', 'form'];
export const IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'];
export const VIDEO_EXT = ['.mp4', '.webm', '.mov', '.m4v'];

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Where a media or logo path lives: public/media/<path>, or an absolute path (the build copies it in). */
export const resolveMedia = (root, src) => (isAbsolute(src) ? src : join(root, 'public', 'media', src));

/**
 * @param {any} video the parsed video.json
 * @param {{root?: string, fileExists?: (path: string) => boolean}} [options]
 * @returns {{errors: string[], warnings: string[]}}
 */
export function validateVideo(video, options = {}) {
  const root = options.root ?? process.cwd();
  const fileExists = options.fileExists ?? existsSync;
  const errors = [];
  const warnings = [];
  const err = (path, message) => errors.push(`${path}: ${message}`);

  if (!video || typeof video !== 'object' || Array.isArray(video)) return {errors: ['video.json must be a JSON object.'], warnings};

  // brand
  const brand = video.brand;
  if (!brand || typeof brand !== 'object') err('brand', 'missing. Give at least {"name": "Your product"}.');
  else {
    if (!isText(brand.name)) err('brand.name', 'must be a non-empty text.');
    if (brand.mode !== undefined && !['light', 'dark'].includes(brand.mode)) err('brand.mode', `must be "light" or "dark", not ${JSON.stringify(brand.mode)}.`);
    for (const [key, value] of Object.entries(brand.colors ?? {})) {
      if (!['bg', 'surface', 'ink', 'muted', 'line', 'accent', 'accent2'].includes(key)) err(`brand.colors.${key}`, 'unknown colour name (use bg, surface, ink, muted, line, accent, accent2).');
      else if (!isText(value) || !HEX.test(value)) err(`brand.colors.${key}`, `must be a hex colour like "#4F6BFF", not ${JSON.stringify(value)}.`);
    }
    if (brand.logo !== undefined) {
      if (!isText(brand.logo)) err('brand.logo', 'must be a file path or an https:// address.');
      else if (!/^https?:\/\//.test(brand.logo) && !fileExists(resolveMedia(root, brand.logo))) err('brand.logo', `file not found: ${brand.logo} (put it in public/media/, give an absolute path or an https:// address).`);
    }
    if (brand.url !== undefined && !isText(brand.url)) err('brand.url', 'must be text.');
    if (brand.gradient !== undefined && typeof brand.gradient !== 'boolean') err('brand.gradient', 'must be true or false.');
    if (brand.buttonShape !== undefined && !['pill', 'rounded', 'square'].includes(brand.buttonShape)) err('brand.buttonShape', 'must be "pill", "rounded" or "square".');
    if (brand.logoIsMark !== undefined && typeof brand.logoIsMark !== 'boolean') err('brand.logoIsMark', 'must be true or false.');
    const google = brand.fonts?.google;
    if (google !== undefined) {
      if (!Array.isArray(google)) err('brand.fonts.google', 'must be a list such as ["Figtree:400,600,700"].');
      else for (const g of google) if (!isText(g) || !/^[A-Za-z0-9 ]+(:[0-9]{3}(,[0-9]{3})*)?$/.test(g)) err('brand.fonts.google', `${JSON.stringify(g)} should look like "Figtree:400,600,700".`);
    }
  }

  // voice, music, sfx, captions, formats
  const voice = video.voice ?? {};
  if (voice.voiceId !== undefined && !isText(voice.voiceId)) err('voice.voiceId', 'must be an ElevenLabs voice id (text).');
  if (voice.modelId !== undefined && !isText(voice.modelId)) err('voice.modelId', 'must be a model id (text).');
  for (const k of ['stability', 'similarityBoost', 'style']) {
    if (voice[k] !== undefined && !(isNum(voice[k]) && voice[k] >= 0 && voice[k] <= 1)) err(`voice.${k}`, 'must be a number from 0 to 1.');
  }
  if (voice.speed !== undefined && !(isNum(voice.speed) && voice.speed >= 0.7 && voice.speed <= 1.2)) err('voice.speed', 'must be a number from 0.7 to 1.2 (1.0 is normal speed).');
  if (voice.speakerBoost !== undefined && typeof voice.speakerBoost !== 'boolean') err('voice.speakerBoost', 'must be true or false.');
  if (video.music?.prompt !== undefined && !isText(video.music.prompt)) err('music.prompt', 'must be text.');
  const caps = video.captions ?? {};
  if (caps.maxWordsWide !== undefined && !(Number.isInteger(caps.maxWordsWide) && caps.maxWordsWide >= 3)) err('captions.maxWordsWide', 'must be a whole number of at least 3.');
  if (caps.maxWordsNarrow !== undefined && !(Number.isInteger(caps.maxWordsNarrow) && caps.maxWordsNarrow >= 2)) err('captions.maxWordsNarrow', 'must be a whole number of at least 2.');
  if (caps.position !== undefined && !['bottom', 'top'].includes(caps.position)) err('captions.position', 'must be "bottom" or "top".');
  if (video.formats !== undefined) {
    if (!Array.isArray(video.formats) || video.formats.length === 0) err('formats', `must be a list such as ["wide", "square"].`);
    else for (const f of video.formats) if (!FORMATS.includes(f)) err('formats', `unknown format ${JSON.stringify(f)} (use ${FORMATS.join(', ')}).`);
  }

  // scenes
  if (!Array.isArray(video.scenes) || video.scenes.length === 0) {
    err('scenes', 'must be a list with at least one scene.');
    return {errors, warnings};
  }
  if (video.scenes.length > 24) err('scenes', `has ${video.scenes.length} scenes; keep it to 24 or fewer.`);

  let words = 0;
  video.scenes.forEach((scene, i) => {
    const at = `scenes[${i}]`;
    if (!scene || typeof scene !== 'object') return err(at, 'must be an object.');
    if (!SCENE_TYPES.includes(scene.type)) return err(`${at}.type`, `unknown scene type ${JSON.stringify(scene.type)} (use ${SCENE_TYPES.join(', ')}).`);
    const t = `${at} (${scene.type})`;

    const say = asList(scene.say);
    if (say.length === 0) err(`${t}.say`, 'needs narration: a text or a list of texts.');
    say.forEach((line, k) => { if (!isText(line)) err(`${t}.say[${k}]`, 'is empty. Every narration line needs text.'); });
    if (scene.show !== undefined) {
      const show = asList(scene.show);
      if (show.length !== say.length) err(`${t}.show`, `has ${show.length} item(s) but say has ${say.length}; they pair up one to one.`);
    }
    if (scene.transition !== undefined && !TRANSITIONS.includes(scene.transition)) err(`${t}.transition`, `unknown transition ${JSON.stringify(scene.transition)} (use ${TRANSITIONS.join(', ')}).`);
    for (const k of ['lead', 'gap', 'tail']) if (scene[k] !== undefined && !(isNum(scene[k]) && scene[k] >= 0 && scene[k] <= 10)) err(`${t}.${k}`, 'must be seconds from 0 to 10.');

    const spoken = say.filter(isText).flatMap(splitWords);
    words += spoken.length;
    if (spoken.length > 90) warnings.push(`${t}: ${spoken.length} spoken words in one scene is long (about ${Math.round(spoken.length / WORDS_PER_SECOND)} s). Split it into two scenes.`);
    const spokenNorm = spoken.map(norm);

    const checkCue = (path, ref) => {
      if (ref === undefined) return;
      if (!isText(ref)) return err(path, 'must be a word from the narration, like "faster" or "faster#2".');
      const {word, occurrence} = parseCue(ref);
      const n = spokenNorm.filter((w) => w === norm(word)).length;
      if (n < occurrence) {
        const sample = [...new Set(spoken)].slice(0, 12).join(', ');
        err(path, `the word ${JSON.stringify(word)} (occurrence ${occurrence}) is not in this scene's narration. Words available include: ${sample}…`);
      }
    };
    checkCue(`${t}.at`, scene.at);

    const items = (min, max, key = 'items') => {
      const list = scene[key];
      if (!Array.isArray(list) || list.length < min || list.length > max) { err(`${t}.${key}`, `needs ${min === max ? min : `${min} to ${max}`} entries.`); return []; }
      return list;
    };

    switch (scene.type) {
      case 'title':
        if (!isText(scene.title)) err(`${t}.title`, 'is required (the headline).');
        break;
      case 'bullets':
        items(1, 5).forEach((it, k) => {
          if (!isText(it?.title)) err(`${t}.items[${k}].title`, 'is required.');
          if (it?.icon !== undefined && !ICON_NAMES.includes(it.icon)) err(`${t}.items[${k}].icon`, `unknown icon ${JSON.stringify(it.icon)}. Available: ${ICON_NAMES.join(', ')}.`);
          checkCue(`${t}.items[${k}].at`, it?.at);
        });
        break;
      case 'steps':
        items(2, 6).forEach((it, k) => {
          if (!isText(it?.title)) err(`${t}.items[${k}].title`, 'is required.');
          checkCue(`${t}.items[${k}].at`, it?.at);
        });
        break;
      case 'stats':
        items(1, 4).forEach((it, k) => {
          if (!(isNum(it?.value) || isText(it?.value))) err(`${t}.items[${k}].value`, 'must be a number or text.');
          if (!isText(it?.label)) err(`${t}.items[${k}].label`, 'is required.');
          checkCue(`${t}.items[${k}].at`, it?.at);
        });
        break;
      case 'quote':
        if (!isText(scene.quote)) err(`${t}.quote`, 'is required (the quote text).');
        break;
      case 'media': {
        if (!isText(scene.src)) { err(`${t}.src`, 'is required: a file in public/media/ or "sample:dashboard" / "sample:form".'); break; }
        if (scene.src.startsWith('sample:')) {
          if (!SAMPLES.includes(scene.src.slice(7))) err(`${t}.src`, `unknown sample ${JSON.stringify(scene.src)} (use ${SAMPLES.map((s) => `sample:${s}`).join(', ')}).`);
        } else {
          const ext = extname(scene.src).toLowerCase();
          if (![...IMAGE_EXT, ...VIDEO_EXT].includes(ext)) err(`${t}.src`, `unsupported file type ${JSON.stringify(ext)} (images: ${IMAGE_EXT.join(' ')}; video: ${VIDEO_EXT.join(' ')}).`);
          else if (!fileExists(resolveMedia(root, scene.src))) err(`${t}.src`, `file not found: ${scene.src} (put it in public/media/ or give an absolute path).`);
        }
        if (scene.fit !== undefined && !['cover', 'contain'].includes(scene.fit)) err(`${t}.fit`, 'must be "cover" or "contain".');
        if (scene.frame !== undefined && !['window', 'phone', 'none'].includes(scene.frame)) err(`${t}.frame`, 'must be "window", "phone" or "none".');
        if (scene.callouts !== undefined) {
          if (!Array.isArray(scene.callouts) || scene.callouts.length > 4) err(`${t}.callouts`, 'must be a list of at most 4.');
          else scene.callouts.forEach((c, k) => {
            if (!isText(c?.text)) err(`${t}.callouts[${k}].text`, 'is required.');
            for (const axis of ['x', 'y']) if (!(isNum(c?.[axis]) && c[axis] >= 0 && c[axis] <= 100)) err(`${t}.callouts[${k}].${axis}`, 'must be a position from 0 to 100 (percent of the picture).');
            checkCue(`${t}.callouts[${k}].at`, c?.at);
          });
        }
        break;
      }
      case 'cta':
        if (!isText(scene.url) && !isText(brand?.url)) warnings.push(`${t}: no url in the scene or in brand.url, so the call to action shows no address.`);
        break;
    }
  });

  if (narrationLines(video).length === 0) err('scenes', 'has no narration at all.');
  const seconds = words / WORDS_PER_SECOND;
  if (seconds > 150) warnings.push(`The narration alone is about ${Math.round(seconds)} s. Launch videos work best under 90 s.`);
  return {errors, warnings};
}

/** Throws one readable error when the video has problems; returns the warnings otherwise. */
export function assertValid(video, options) {
  const {errors, warnings} = validateVideo(video, options);
  if (errors.length) throw new Error(`video.json has ${errors.length} problem${errors.length > 1 ? 's' : ''}:\n- ${errors.join('\n- ')}`);
  return warnings;
}
