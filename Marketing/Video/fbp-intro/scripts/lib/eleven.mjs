// ElevenLabs access. The key comes from the ELEVENLABS_API_KEY environment variable, or from an env file
// given with --env (kept outside the project). It is never printed, logged or written anywhere.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const ALLOWED = ['ELEVENLABS_API_KEY', 'ELEVENLABS_BASE_URL'];

export function loadEnvFile(path) {
  let text;
  try { text = readFileSync(resolve(path), 'utf8'); } catch (e) { throw new Error(`Cannot read the env file ${path}: ${e.code ?? e.message}`); }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Z_]+)\s*=\s*(.*)$/.exec(line);
    if (!m || !ALLOWED.includes(m[1])) continue; // only these two names are ever read from the file
    const value = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
    if (value) process.env[m[1]] = value;
  }
}

export function config(flags = {}) {
  if (flags.env) loadEnvFile(flags.env);
  return {key: process.env.ELEVENLABS_API_KEY, base: (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '')};
}

export const requireKey = (cfg) => {
  if (!cfg.key) {
    throw new Error('No ElevenLabs key found. Set the ELEVENLABS_API_KEY environment variable, or pass --env <file> (a file that contains ELEVENLABS_API_KEY=...). For a no-credit trial run use --offline.');
  }
};

const HINTS = {
  401: 'The key was rejected. Check ELEVENLABS_API_KEY.',
  402: 'Your plan does not allow this request: either it is out of credit, or the feature needs a paid plan (on the free plan, Voice Library voices and the music API are not available through the API; use a voice from My Voices and --no-music, or upgrade).',
  403: 'The key is not allowed to do this (voice, model or feature not on this plan).',
  404: 'Not found. Check voice.voiceId in video.json.',
  422: 'The request was refused as invalid. Check voice.voiceId and voice.modelId.',
  429: 'Too many requests or the plan limit is reached. Wait and run again; finished files are kept.',
};

/** Hints keyed by ElevenLabs' own error code, which is more precise than the HTTP status. */
const CODE_HINTS = {
  quota_exceeded: 'The request needs more credits than are left: either the API key has its own credit limit (raise it under API keys in ElevenLabs) or the plan\'s monthly credits are used up.',
  missing_permissions: 'The API key lacks a permission this step needs. Under API keys in ElevenLabs, enable Text to Speech and Sound Effects (and Music for the music bed).',
  paid_plan_required: 'This needs a paid ElevenLabs plan (on the free plan, Voice Library voices and the music API are not available through the API; use a voice from My Voices and --no-music, or upgrade).',
};

const codeOf = (detail) => { try { return JSON.parse(detail)?.detail?.code; } catch { return undefined; } };

export class ApiError extends Error {
  constructor(status, detail) {
    const hint = CODE_HINTS[codeOf(detail)] ?? HINTS[status] ?? '';
    super(`ElevenLabs answered HTTP ${status}. ${hint} ${detail}`.trim());
    this.status = status;
  }
}

/** POSTs JSON and returns the Response. Errors never include the key or request headers. */
export async function post(cfg, path, body) {
  requireKey(cfg);
  let res;
  try {
    res = await fetch(`${cfg.base}${path}`, {method: 'POST', headers: {'xi-api-key': cfg.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  } catch (e) {
    throw new Error(`Could not reach ElevenLabs (${e.cause?.code ?? e.message}). Check the network, or use --offline.`);
  }
  if (!res.ok) {
    const text = (await res.text()).split(cfg.key).join('***').slice(0, 300);
    throw new ApiError(res.status, text);
  }
  return res;
}
