// Estimated speech timing, used when there is no recorded voice (offline mode and the studio preview).
import {splitWords} from './words.mjs';

export const WORDS_PER_SECOND = 2.6;
const PAD = 0.35;

/** {duration, speechEnd, words:[{text,start,end}]} for a line of text, spread by word length. */
export function estimateLine(text) {
  const words = splitWords(text);
  const speech = Math.max(0.4, words.length / WORDS_PER_SECOND);
  const weights = words.map((w) => w.length + 1.5);
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  let t = 0.05;
  const out = words.map((w, i) => {
    const span = (weights[i] / total) * speech;
    const word = {text: w, start: t, end: t + span * 0.92};
    t += span;
    return word;
  });
  return {duration: t + PAD, speechEnd: out.at(-1)?.end ?? 0, words: out};
}
