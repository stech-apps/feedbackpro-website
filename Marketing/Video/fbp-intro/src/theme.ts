import type {Brand} from './types';

const hex = (c: string) => {
  const h = c.replace('#', '');
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

export const mix = (a: string, b: string, t: number) => {
  const x = hex(a);
  const y = hex(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};
export const alpha = (c: string, a: number) => {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${a})`;
};

const light = {bg: '#F7F8FC', surface: '#FFFFFF', ink: '#1E2340', muted: '#626A88', line: '#E3E7F2', accent: '#4F6BFF', accent2: '#22C3A6'};
const dark = {bg: '#0E1220', surface: '#181E33', ink: '#F2F4FB', muted: '#9AA3C2', line: '#2A3252', accent: '#7C8CFF', accent2: '#3DD6B5'};

const SYSTEM = '"Segoe UI Variable Display", "Segoe UI", Inter, system-ui, -apple-system, "Helvetica Neue", Arial, "Noto Sans", "Noto Naskh Arabic", sans-serif';

export type Theme = ReturnType<typeof makeTheme>;

export function makeTheme(brand: Brand) {
  const dim = brand.mode === 'dark';
  const c = {...(dim ? dark : light), ...brand.colors};
  return {
    dark: dim,
    ...c,
    accentTint: mix(c.bg, c.accent, dim ? 0.2 : 0.12),
    accent2Tint: mix(c.bg, c.accent2, dim ? 0.2 : 0.12),
    gradient: brand.gradient === false ? c.accent : `linear-gradient(135deg, ${c.accent} 0%, ${c.accent2} 100%)`,
    onAccent: '#FFFFFF',
    font: {display: brand.fonts?.display ?? SYSTEM, text: brand.fonts?.text ?? SYSTEM},
    shadow: {
      card: dim ? '0 24px 60px rgba(0,0,0,.45), 0 4px 14px rgba(0,0,0,.3)' : '0 24px 60px rgba(30,35,64,.10), 0 4px 14px rgba(30,35,64,.05)',
      soft: dim ? '0 12px 32px rgba(0,0,0,.35)' : '0 12px 32px rgba(30,35,64,.08)',
    },
  };
}
