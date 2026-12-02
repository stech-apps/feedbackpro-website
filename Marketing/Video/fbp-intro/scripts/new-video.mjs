// Copies this project into a new folder, so each video gets its own project.
//   npm run new -- ../my-video [--from ../examples/launch.json] [--brand stech]
// --brand copies a brand profile from <skill>/brands/<name>.json (brand look, and voice if the profile has one) into video.json.
// Then: cd ../my-video && npm install && npm run doctor
import {cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, relative, resolve, sep} from 'node:path';
import {isMain, parseArgs} from './lib/args.mjs';
import {ROOT} from './lib/project.mjs';

const SKIP = new Set(['node_modules', 'out', '_imported', '.git']);

export function scaffold(target, from, brand) {
  const dest = resolve(process.cwd(), target);
  if (dest === ROOT || dest.startsWith(ROOT + sep)) throw new Error('Choose a folder outside this project.');
  if (existsSync(dest) && readdirSync(dest).length > 0) throw new Error(`${dest} is not empty. Choose a new folder.`);
  mkdirSync(dest, {recursive: true});
  cpSync(ROOT, dest, {
    recursive: true,
    filter: (src) => {
      const rel = relative(ROOT, src);
      if (!rel) return true;
      const parts = rel.split(sep);
      if (parts.some((p) => SKIP.has(p)) || basename(src).startsWith('.env')) return false;
      if (parts[0] === 'public' && parts[1] === 'audio' && basename(src) !== '.gitkeep' && parts.length > 2) return false; // generated sound is not copied
      return true;
    },
  });
  if (from) {
    const source = resolve(process.cwd(), from);
    if (!existsSync(source)) throw new Error(`Video file not found: ${source}`);
    cpSync(source, join(dest, 'video.json'));
  }
  if (brand) applyBrand(join(dest, 'video.json'), brand);
  return dest;
}

/** The brand profiles folder that ships with the kit (next to template/). */
export const BRANDS = resolve(ROOT, '..', 'brands');

export const listBrands = () => (existsSync(BRANDS) ? readdirSync(BRANDS).filter((f) => f.endsWith('.json') && !f.startsWith('_')).map((f) => f.replace(/\.json$/, '')) : []);

/** Copies a brand profile's look (and voice, when it has one) into a video file. Scenes and narration are kept. */
export function applyBrand(videoFile, name) {
  const file = name.endsWith('.json') ? resolve(process.cwd(), name) : join(BRANDS, `${name}.json`);
  if (!existsSync(file)) throw new Error(`No brand profile "${name}". Known: ${listBrands().join(', ') || 'none'}. Make one from ${join(BRANDS, '_template.json')}.`);
  const profile = JSON.parse(readFileSync(file, 'utf8'));
  const video = JSON.parse(readFileSync(videoFile, 'utf8'));
  video.brand = {...profile.brand};
  // A logo bundled with the kit (brands/assets/...) is copied into the project's media folder.
  if (video.brand.logo && /^assets\//.test(video.brand.logo)) {
    const src = join(BRANDS, video.brand.logo);
    if (!existsSync(src)) throw new Error(`Brand logo not found: ${src}`);
    const dir = join(dirname(videoFile), 'public', 'media', 'brand');
    mkdirSync(dir, {recursive: true});
    cpSync(src, join(dir, basename(src)));
    video.brand.logo = `brand/${basename(src)}`;
  }
  if (profile.voice?.voiceId && !profile.voice.voiceId.startsWith('<')) video.voice = {...video.voice, ...profile.voice};
  writeFileSync(videoFile, `${JSON.stringify(video, null, 2)}\n`);
  const todo = profile.profile?.toConfirm ?? [];
  if (!profile.profile?.confirmedByUser || todo.length) console.log(`Brand "${profile.brand.name}": confirm it with the user before building.${todo.length ? ` Still to confirm: ${todo.join('; ')}.` : ''}`);
  return profile;
}

if (isMain(import.meta.url)) {
  try {
    const {flags, rest} = parseArgs();
    if (!rest[0]) throw new Error(`Usage: npm run new -- <folder> [--from <video.json>] [--brand <${listBrands().join('|') || 'name'}>]`);
    const dest = scaffold(rest[0], flags.from, flags.brand);
    console.log(`Created ${dest}\nNext:\n  cd ${dest}\n  npm install\n  npm run doctor\n  npm run build -- --offline      (free trial run)`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
