// Paths and small helpers shared by the scripts.
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {basename, dirname, isAbsolute, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertValid, resolveMedia} from '../../src/shared/validate.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = join(ROOT, 'out');
export const PUBLIC = join(ROOT, 'public');
export const FINAL = join(OUT, 'final');

export const ensureDir = (dir) => mkdirSync(dir, {recursive: true});
export const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
export const writeJson = (file, value) => { ensureDir(dirname(file)); writeFileSync(file, JSON.stringify(value, null, 2)); };
export const sha = (text, n = 12) => createHash('sha1').update(text).digest('hex').slice(0, n);
export const slugify = (text) => String(text).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'video';

/** Reads a video file (default ./video.json in the project) without checking it. */
export function readVideo(file) {
  const path = file ? resolve(process.cwd(), file) : join(ROOT, 'video.json');
  if (!existsSync(path)) throw new Error(`Video file not found: ${path}`);
  let video;
  try { video = readJson(path); } catch (e) { throw new Error(`${path} is not valid JSON: ${e.message}`); }
  delete video.$schema;
  return {video, path};
}

/**
 * Reads, checks and prepares a video: absolute media paths are copied into public/media/_imported
 * so the film page can load them. Throws one readable error when something is wrong.
 */
export function loadVideo(file) {
  const {video, path} = readVideo(file);
  const warnings = assertValid(video, {root: ROOT});
  const imported = (src) => {
    if (!src || !isAbsolute(src)) return src;
    const dest = join('_imported', `${sha(src, 8)}-${basename(src)}`);
    ensureDir(join(PUBLIC, 'media', '_imported'));
    copyFileSync(resolveMedia(ROOT, src), join(PUBLIC, 'media', dest));
    return dest.replace(/\\/g, '/');
  };
  if (video.brand.logo) video.brand.logo = imported(video.brand.logo);
  for (const scene of video.scenes) if (scene.type === 'media' && !scene.src.startsWith('sample:')) scene.src = imported(scene.src);
  return {video, path, warnings};
}

export const outputName = (video) => slugify(`${video.brand.name}-${video.slug ?? 'video'}`);

export const ffprobeDuration = (file) =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

export function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], {encoding: 'utf8'});
  if (r.error) throw new Error(`ffmpeg could not be started (${r.error.message}). Run npm run doctor.`);
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.slice(-600)}`);
}

/** Silent (or, for checking levels, a quiet tone) audio file of a given length. */
export function placeholderAudio(file, seconds, tone = false) {
  ensureDir(dirname(file));
  const source = tone ? `sine=frequency=220:sample_rate=44100` : 'anullsrc=r=44100:cl=mono';
  ffmpeg(['-y', '-f', 'lavfi', '-i', source, '-t', String(seconds), ...(tone ? ['-af', 'volume=0.2'] : []), '-c:a', 'libmp3lame', '-b:a', '48k', file]);
}

/** Path of the HyperFrames command line tool in node_modules. */
export function hyperframesCli() {
  const require = createRequire(join(ROOT, 'package.json'));
  let pkgPath;
  try { pkgPath = require.resolve('hyperframes/package.json'); } catch { throw new Error('HyperFrames is not installed. Run npm install in the project folder.'); }
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.hyperframes;
  return join(dirname(pkgPath), bin);
}

/** HyperFrames runs locally: no usage reports, no update checks, no skill installs, no .env loading. */
export const HYPERFRAMES_ENV = {
  HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_SKIP_SKILLS: '1',
  HYPERFRAMES_NO_AUTO_INSTALL: '1', HYPERFRAMES_NO_OPTIONAL_INSTALL: '1', HYPERFRAMES_NO_CAPTURE_DOTENV: '1',
};

/** The environment for HyperFrames: the kit's own settings, and never the ElevenLabs key. */
const hyperframesEnv = () => {
  const env = {...process.env, ...HYPERFRAMES_ENV};
  for (const k of Object.keys(env)) if (k.startsWith('ELEVENLABS')) delete env[k];
  return env;
};

/** Runs a HyperFrames command, showing one progress line per 10% instead of a line per frame. */
export function runHyperframes(args, {label = args[0], cwd = ROOT, stdio = 'pipe'} = {}) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [hyperframesCli(), ...args], {cwd, env: hyperframesEnv(), stdio: stdio === 'inherit' ? 'inherit' : ['ignore', 'pipe', 'pipe']});
    if (stdio === 'inherit') {
      child.on('error', reject);
      child.on('close', (code) => (code === 0 ? resolvePromise() : reject(new Error(`hyperframes ${args[0]} failed (exit ${code}).`))));
      return;
    }
    let nextPct = 10;
    let pending = '';
    let tail = '';
    const onData = (chunk) => {
      pending += chunk.toString();
      const parts = pending.split(/\r|\n/);
      pending = parts.pop() ?? '';
      for (const raw of parts) {
        const line = raw.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
        tail = `${tail}${line}\n`.slice(-6000);
        const m = /^@hf-progress (\{.*\})/.exec(line.trim());
        if (m) {
          let pct = 0;
          try { pct = Number(JSON.parse(m[1]).pct) || 0; } catch { /* not a progress line */ }
          while (nextPct <= 100 && pct >= nextPct) { console.log(`  ${label}: ${nextPct}%`); nextPct += 10; }
        }
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else {
        const useful = tail.split('\n').filter((l) => l.trim() && !/^@hf-|█|░/.test(l.trim())).slice(-20).join('\n');
        reject(new Error(`hyperframes ${args[0]} failed (exit ${code}). Last output:\n${useful}`));
      }
    });
  });
}
