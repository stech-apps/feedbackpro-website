// Audio helpers: decode any file to float samples with ffmpeg, write float WAV files, and clean voice clips.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';

export const RATE = 48000;

/** Decodes an audio file to interleaved 32-bit float samples at 48 kHz. */
export function decode(file, channels = 2) {
  const buf = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', String(channels), '-ar', String(RATE), '-'],
    {maxBuffer: 1024 * 1024 * 1024});
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
}

/** Writes a 32-bit float WAV file. */
export function writeWav(file, samples, channels = 2) {
  const data = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * channels * 4, 28); h.writeUInt16LE(channels * 4, 32); h.writeUInt16LE(32, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([h, data]));
}

const WIN = 0.01; // seconds per level reading
const QUIET_DB = -50; // below this a 10 ms window counts as silence
const GAP = 0.25; // a pause this long separates speech from a stray sound
const MAX_STRAY = 0.6; // longer sounds are kept (they may be real speech) and reported instead
const PAD = 0.12; // silence kept after the last speech
const FADE = 0.04;

/** Loudness in dB of each 10 ms window. */
const levels = (x) => {
  const n = Math.round(WIN * RATE);
  const out = [];
  for (let i = 0; i + n <= x.length; i += n) {
    let s = 0;
    for (let j = i; j < i + n; j++) s += x[j] * x[j];
    out.push(10 * Math.log10(s / n + 1e-12));
  }
  return out;
};

/** Runs of sound ([startWindow, endWindow)) separated by silences of at least GAP. */
const islands = (db) => {
  const gapWin = Math.round(GAP / WIN);
  const runs = [];
  let start = -1;
  let quiet = 0;
  db.forEach((v, i) => {
    if (v > QUIET_DB) {
      if (start < 0) start = i;
      quiet = 0;
    } else if (start >= 0 && ++quiet >= gapWin) {
      runs.push([start, i - quiet + 1]);
      start = -1;
      quiet = 0;
    }
  });
  if (start >= 0) runs.push([start, db.length - quiet]);
  return runs;
};

/**
 * Removes stray sounds that ElevenLabs sometimes leaves before the first word or after the last one
 * (a hiss, an "s", a breath or a click, set apart from the speech by a pause), and fades the clip's edges.
 * Returns the cleaned mono samples, how much was cut at the start, the new length, where speech ends and notes for the log.
 */
export function cleanVoice(file, words) {
  const x = decode(file, 1);
  const total = x.length / RATE;
  const db = levels(x);
  const runs = islands(db).map(([a, b]) => [a * WIN, b * WIN]);
  const notes = [];
  if (runs.length === 0 || words.length === 0) return {samples: x, offset: 0, duration: total, speechEnd: total, notes};

  const firstWord = words[0].start;
  const lastWordStart = words.at(-1).start;
  // Speech is every run that overlaps the words; short runs outside them are strays.
  const isStray = ([a, b], side) => (side === 'end' ? a > lastWordStart + 0.05 : b < firstWord - 0.05) && b - a <= MAX_STRAY;
  let first = 0;
  let last = runs.length - 1;
  while (last > first && isStray(runs[last], 'end')) { notes.push(`removed a stray ${(runs[last][1] - runs[last][0]).toFixed(2)} s sound after the last word`); last--; }
  while (first < last && isStray(runs[first], 'start')) { notes.push(`removed a stray ${(runs[first][1] - runs[first][0]).toFixed(2)} s sound before the first word`); first++; }
  const tailRun = runs[last];
  if (tailRun[0] > lastWordStart + 0.05 && last > 0) notes.push(`a ${(tailRun[1] - tailRun[0]).toFixed(2)} s sound after the last word was kept because it is long: listen to this line`);

  const startCut = first > 0 ? Math.max(0, runs[first][0] - PAD) : 0;
  const endCut = last < runs.length - 1 ? Math.min(total, runs[last][1] + PAD) : total;
  const a = Math.round(startCut * RATE);
  const b = Math.round(endCut * RATE);
  const out = new Float32Array(x.subarray(a, b));
  const f = Math.round(FADE * RATE);
  for (let i = 0; i < Math.min(f, out.length); i++) {
    if (first > 0) out[i] *= i / f;
    out[out.length - 1 - i] *= i / f;
  }
  return {samples: out, offset: startCut, duration: out.length / RATE, speechEnd: Math.min(out.length / RATE, tailRun[1] - startCut), notes};
}
