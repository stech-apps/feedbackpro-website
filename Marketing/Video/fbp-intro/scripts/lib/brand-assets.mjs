// Brand assets the film needs as local files: a logo given as an https:// address, and Google Fonts named in
// brand.fonts.google. Downloaded once into public/media/ (cached), then the video uses the local copies.
// Fonts come from Fontsource (https://fontsource.org), which republishes Google Fonts on the npm registry
// under their own open licences (mostly SIL OFL 1.1).
import {execFileSync} from 'node:child_process';
import {existsSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {extname, join} from 'node:path';
import {ensureDir, PUBLIC, sha, slugify} from './project.mjs';

const REGISTRY = process.env.NPM_CONFIG_REGISTRY?.replace(/\/+$/, '') || 'https://registry.npmjs.org';

async function download(url) {
  const res = await fetch(url, {headers: {'user-agent': 'brand-video-kit'}});
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** "Figtree:400,600,700" -> {family: "Figtree", slug: "figtree", weights: [400, 600, 700]} */
export const parseGoogleFont = (spec) => {
  const [family, w] = String(spec).split(':');
  const weights = w ? w.split(',').map(Number) : [400, 700];
  return {family: family.trim(), slug: slugify(family.trim()), weights};
};

/** Downloads one family's Latin files for the given weights. Returns [{family, src, weight}] relative to public/media/. */
async function fetchFont({family, slug, weights}) {
  const dir = join(PUBLIC, 'media', 'fonts', slug);
  const want = (w) => `${slug}-latin-${w}-normal.woff2`;
  const missing = weights.filter((w) => !existsSync(join(dir, want(w))));
  if (missing.length) {
    const meta = JSON.parse((await download(`${REGISTRY}/@fontsource/${slug}/latest`)).toString());
    ensureDir(dir);
    const tgz = join(dir, `.${slug}.tgz`);
    writeFileSync(tgz, await download(meta.dist.tarball));
    const inside = execFileSync('tar', ['-tzf', tgz], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024}).split('\n');
    const pick = missing.map((w) => `package/files/${want(w)}`).filter((f) => inside.includes(f));
    if (pick.length) execFileSync('tar', ['-xzf', tgz, '-C', dir, '--strip-components=2', ...pick]);
    const license = inside.find((f) => /^package\/LICENSE/i.test(f));
    if (license) execFileSync('tar', ['-xzf', tgz, '-C', dir, '--strip-components=1', license]);
    rmSync(tgz, {force: true});
    const notFound = missing.filter((w) => !existsSync(join(dir, want(w))));
    if (notFound.length) console.warn(`warning: ${family} has no weight ${notFound.join(', ')} on Fontsource; the nearest weight will be used.`);
  }
  const all = readdirSync(dir).filter((f) => /-latin-\d+-normal\.woff2$/.test(f))
    .map((f) => ({family, src: `fonts/${slug}/${f}`, weight: Number(/-(\d+)-normal/.exec(f)[1])}));
  const chosen = all.filter((f) => weights.includes(f.weight));
  return chosen.length ? chosen : all;
}

/**
 * Makes the brand's logo and fonts local. Changes `video.brand` in memory only (video.json is not rewritten).
 * Problems become warnings: the video still builds, with the monogram instead of the logo or system fonts.
 */
export async function prepareBrandAssets(video, {log = console.log} = {}) {
  const brand = video.brand;
  if (/^https?:\/\//.test(brand.logo ?? '')) {
    const ext = (extname(new URL(brand.logo).pathname) || '.png').toLowerCase();
    const rel = `brand/logo-${sha(brand.logo, 8)}${ext}`;
    const path = join(PUBLIC, 'media', rel);
    try {
      if (!existsSync(path)) {
        ensureDir(join(PUBLIC, 'media', 'brand'));
        writeFileSync(path, await download(brand.logo));
        log(`logo downloaded from ${brand.logo}`);
      }
      brand.logo = rel;
    } catch (e) {
      log(`warning: could not download the logo (${e.message}); the video uses a monogram instead. Put the logo file in public/media/ and set brand.logo to its name.`);
      delete brand.logo;
    }
  }
  const google = brand.fonts?.google ?? [];
  if (google.length) {
    const files = [];
    for (const spec of google) {
      const font = parseGoogleFont(spec);
      try {
        const got = await fetchFont(font);
        files.push(...got);
        if (!got.length) log(`warning: no font files found for ${font.family}; system fonts are used instead.`);
      } catch (e) {
        log(`warning: could not fetch the font ${font.family} (${e.message}); system fonts are used instead.`);
      }
    }
    brand.fonts = {...brand.fonts, files: [...(brand.fonts.files ?? []), ...files]};
  }
  return video;
}
