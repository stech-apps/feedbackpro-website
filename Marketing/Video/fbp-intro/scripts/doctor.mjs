// Checks that this computer can make the video and says what to install when it cannot.
//   node scripts/doctor.mjs
import {spawnSync} from 'node:child_process';
import {existsSync, statfsSync} from 'node:fs';
import {join} from 'node:path';
import {isMain} from './lib/args.mjs';
import {HYPERFRAMES_ENV, ROOT} from './lib/project.mjs';

const INSTALL = {
  ffmpeg: {
    win32: 'winget install Gyan.FFmpeg   (then open a new terminal)',
    darwin: 'brew install ffmpeg',
    linux: 'sudo apt install ffmpeg   (or your distribution\'s package manager)',
  },
  node: {win32: 'winget install OpenJS.NodeJS.LTS', darwin: 'brew install node', linux: 'install Node.js 22 (22.19 or newer) from https://nodejs.org or your package manager'},
};
const how = (what) => INSTALL[what][process.platform] ?? INSTALL[what].linux;

const results = [];
const check = (name, ok, detail, fix) => results.push({name, ok, detail, fix});
const warn = (name, detail, fix) => results.push({name, ok: null, detail, fix});

// Node (HyperFrames needs 22.19 or newer)
const [major, minor] = process.versions.node.split('.').map(Number);
check('Node.js 22.19 or newer', major > 22 || (major === 22 && minor >= 19), `found ${process.versions.node}`, `Install a current Node.js: ${how('node')}`);

// ffmpeg and ffprobe
for (const tool of ['ffmpeg', 'ffprobe']) {
  const r = spawnSync(tool, ['-version'], {encoding: 'utf8'});
  const first = r.status === 0 ? r.stdout.split('\n')[0].trim() : '';
  check(tool, r.status === 0, first || 'not found on PATH', `Install it: ${how('ffmpeg')}`);
}

// dependencies
const installed = existsSync(join(ROOT, 'node_modules', 'hyperframes')) && existsSync(join(ROOT, 'node_modules', 'react-dom'));
check('npm packages', installed, installed ? 'installed' : 'not installed', 'Run: npm install   (in the project folder)');

// a browser HyperFrames can render with
if (installed) {
  const r = spawnSync(process.execPath, [join(ROOT, 'node_modules', 'hyperframes', 'bin', 'hyperframes.mjs'), 'browser', 'path'], {encoding: 'utf8', env: {...process.env, ...HYPERFRAMES_ENV}});
  const path = (r.stdout ?? '').trim().split('\n').pop();
  if (r.status === 0 && path && existsSync(path)) check('Browser for rendering', true, path);
  else warn('Browser for rendering', 'none yet', 'HyperFrames downloads one on the first render (about 100 MB, needs internet), or run: npx hyperframes browser ensure');
}

// ElevenLabs key: present or not, never the value
const hasKey = !!process.env.ELEVENLABS_API_KEY;
if (hasKey) check('ElevenLabs key', true, 'ELEVENLABS_API_KEY is set (value not shown)');
else warn('ElevenLabs key', 'ELEVENLABS_API_KEY is not set', 'Set it, or pass --env <file>, to make a real voice. Not needed for --offline trial runs.');

// disk
try {
  const fs = statfsSync(ROOT);
  const free = (fs.bavail * fs.bsize) / 1e9;
  check('Free disk space', free >= 2, `${free.toFixed(1)} GB free`, 'Free up at least 2 GB for renders.');
} catch {
  warn('Free disk space', 'could not be read', 'Make sure at least 2 GB is free.');
}
let failed = 0;
for (const r of results) {
  const mark = r.ok === true ? 'ok  ' : r.ok === false ? 'FAIL' : 'note';
  console.log(`${mark}  ${r.name}: ${r.detail}`);
  if (r.ok !== true && r.fix) console.log(`      -> ${r.fix}`);
  if (r.ok === false) failed++;
}
console.log(failed ? `\n${failed} problem${failed > 1 ? 's' : ''} to fix before building.` : '\nReady to build.');
if (isMain(import.meta.url)) process.exit(failed ? 1 : 0);
