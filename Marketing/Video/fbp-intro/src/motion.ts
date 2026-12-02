// Easing and interpolation used by the scenes, the captions and the sound mix. No dependencies.
// ---- easing ----
export type EasingFn = (t: number) => number;

/** Cubic bezier easing like CSS cubic-bezier(x1, y1, x2, y2). */
const bezier = (x1: number, y1: number, x2: number, y2: number): EasingFn => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-6) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
};

export const Easing = {
  linear: (t: number) => t,
  cubic: (t: number) => t * t * t,
  bezier,
  inOut: (fn: EasingFn): EasingFn => (t) => (t < 0.5 ? fn(t * 2) / 2 : 1 - fn((1 - t) * 2) / 2),
};

type Extrapolate = 'extend' | 'clamp' | 'identity';
type InterpolateOptions = {extrapolateLeft?: Extrapolate; extrapolateRight?: Extrapolate; easing?: EasingFn};

/** Maps a value from one range to another, piece by piece, with optional easing and clamping. */
export function interpolate(input: number, inputRange: readonly number[], outputRange: readonly number[], options: InterpolateOptions = {}): number {
  const {extrapolateLeft = 'extend', extrapolateRight = 'extend', easing = Easing.linear} = options;
  const n = inputRange.length;
  if (n < 2 || n !== outputRange.length) throw new Error('interpolate: ranges must have the same length (at least 2)');
  let seg = 0;
  while (seg < n - 2 && input > inputRange[seg + 1]) seg++;
  const [a, b] = [inputRange[seg], inputRange[seg + 1]];
  const [c, d] = [outputRange[seg], outputRange[seg + 1]];
  if (input < inputRange[0]) {
    if (extrapolateLeft === 'clamp') return outputRange[0];
    if (extrapolateLeft === 'identity') return input;
  }
  if (input > inputRange[n - 1]) {
    if (extrapolateRight === 'clamp') return outputRange[n - 1];
    if (extrapolateRight === 'identity') return input;
  }
  let t = b === a ? 1 : (input - a) / (b - a);
  if (t >= 0 && t <= 1) t = easing(t);
  return c + (d - c) * t;
}

