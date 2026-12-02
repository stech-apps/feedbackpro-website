// Where the sound goes: the voice lines, a music bed that dips under the voice, and sound effects on the
// moments that show something new. The build mixes these into one audio track (scripts/mix.mjs).
import {interpolate} from './motion';
import {Plan, reveals, screenClicks} from './timeline';
import type {Assets} from './types';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const MUSIC_START = 12;

export type Fx = {file: string; at: number; volume: number};

/** Sound effects placed from the plan: a whoosh per transition, a pop per reveal, a click per callout, a sparkle at the end. */
export function buildEffects(plan: Plan, assets: Assets): Fx[] {
  const sfx = assets.sfx ?? {};
  const out: Fx[] = [];
  const add = (name: keyof typeof sfx, at: number, volume: number) => { const file = sfx[name]; if (file) out.push({file, at, volume}); };

  plan.scenes.forEach((s, i) => {
    if (i > 0 && s.transition !== 'none') add('whoosh', s.from - 4, 0.22);
    const marks = reveals(plan, i);
    if (s.scene.type === 'bullets' || s.scene.type === 'steps' || s.scene.type === 'stats') {
      let last = -99;
      for (const m of marks) { if (m - last >= 6) add('pop', s.from + m, 0.2); last = m; }
    }
    if (s.scene.type === 'media') for (const m of marks) add('click', s.from + m - 1, 0.4);
    if (s.scene.type === 'screen') for (const m of screenClicks(plan, i)) add('click', s.from + m, 0.5);
    if (s.scene.type === 'title') add('pop', s.from + marks[0] + 2, 0.18);
    if (s.scene.type === 'cta') {
      add('pop', s.from + marks[1] - 2, 0.28);
      add('sparkle', s.from + marks[1] + 4, 0.26);
    }
  });
  return out.filter((fx) => fx.at >= 0);
}

/** Music level at a frame of the video: under the voice, a little higher in the gaps, faded in and out. */
export function musicVolume(plan: Plan, absFrame: number) {
  const spans = plan.scenes.flatMap((s) => s.voices.map((v) => [v.from, v.from + v.duration] as const));
  let d = Infinity;
  for (const [a, b] of spans) {
    if (absFrame >= a && absFrame <= b) { d = 0; break; }
    d = Math.min(d, Math.abs(absFrame - a), Math.abs(absFrame - b));
  }
  const level = interpolate(d, [0, 12], [0.17, 0.32], clamp);
  const fadeIn = interpolate(absFrame, [MUSIC_START, MUSIC_START + 24], [0, 1], clamp);
  const fadeOut = interpolate(absFrame, [plan.total - 45, plan.total - 1], [1, 0], clamp);
  return level * fadeIn * fadeOut;
}

/** Every voice line with its start frame and length in frames. */
export const voiceClips = (plan: Plan) =>
  plan.scenes.flatMap((s) => s.voices).filter((v) => v.file).map((v) => ({file: v.file!, at: v.from, frames: v.duration}));
