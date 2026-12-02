import React, {createContext, useContext} from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useVideoConfig} from './engine';
import {ICONS} from './shared/icons.mjs';
import {alpha, makeTheme, mix, Theme} from './theme';
import type {Brand, IconName} from './types';

export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const easeInOut = Easing.inOut(Easing.cubic);

/** 0 to 1 between `at` and `at + dur`. */
export const progress = (frame: number, at: number, dur = 18, easing: (t: number) => number = ease) =>
  interpolate(frame, [at, at + dur], [0, 1], {...clamp, easing});

/** Fade and rise into place. */
export const rise = (frame: number, at: number, dist = 24, dur = 18): React.CSSProperties => {
  const p = progress(frame, at, dur);
  return {opacity: p, transform: `translateY(${(1 - p) * dist}px)`};
};

export const useLayout = () => {
  const {width, height} = useVideoConfig();
  const ratio = width / height;
  return {width, height, wide: ratio > 1.2, tall: ratio < 0.8};
};

// ---- brand context ----
const Ctx = createContext<{brand: Brand; theme: Theme}>({brand: {name: ''}, theme: makeTheme({name: ''})});
export const BrandProvider: React.FC<{brand: Brand; children: React.ReactNode}> = ({brand, children}) => {
  const value = React.useMemo(() => ({brand, theme: makeTheme(brand)}), [brand]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};
export const useBrand = () => useContext(Ctx);

// ---- icons ----
export const Icon: React.FC<{name: IconName; size?: number; color?: string; stroke?: number; style?: React.CSSProperties}> = ({name, size = 28, color = 'currentColor', stroke = 2, style}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}>
    {(ICONS[name] ?? ICONS.check).map((d: string, i: number) => <path key={i} d={d} />)}
  </svg>
);

/** The brand logo, or a monogram when there is none. */
export const Logo: React.FC<{size?: number}> = ({size = 64}) => {
  const {brand, theme} = useBrand();
  if (brand.logo) {
    const src = brand.logo.startsWith('data:') || brand.logo.startsWith('http') ? brand.logo : staticFile(`media/${brand.logo}`);
    return <Img src={src} style={{height: size, width: 'auto', maxWidth: size * 6, objectFit: 'contain'}} />;
  }
  return (
    <div style={{width: size, height: size, borderRadius: size * 0.28, background: theme.gradient, display: 'grid', placeItems: 'center',
      color: theme.onAccent, fontFamily: theme.font.display, fontWeight: 700, fontSize: size * 0.52, boxShadow: `0 ${size * 0.18}px ${size * 0.4}px ${alpha(theme.accent, 0.35)}`}}>
      {Array.from(brand.name.trim())[0]?.toUpperCase() ?? '•'}
    </div>
  );
};

/** FeedbackPro background: the website's hero grid on tinted blue-white, no blobs. */
export const BrandBackground: React.FC<{frame: number; tone?: 'plain' | 'tinted'}> = ({frame}) => {
  const off = (frame * 0.15) % 48;
  return (
    <AbsoluteFill style={{background: '#F2F6FF', overflow: 'hidden'}}>
      <AbsoluteFill style={{backgroundImage: 'linear-gradient(#BCC5E3 1px, transparent 1px), linear-gradient(90deg, #BCC5E3 1px, transparent 1px)', backgroundSize: '48px 48px',
        backgroundPosition: `${off}px ${off}px`, opacity: 0.32, WebkitMaskImage: 'radial-gradient(ellipse 80% 75% at 50% 45%, #000 35%, transparent 100%)'}} />
      <div style={{position: 'absolute', top: 0, right: 0, width: 1100, height: 700, background: 'radial-gradient(ellipse at 70% 0%, rgba(37,99,235,0.07) 0%, transparent 70%)'}} />
    </AbsoluteFill>
  );
};

/** A heading that shrinks for long text so it never leaves its box. */
export const fitSize = (text: string, sizes: [number, number][], min: number) => {
  const n = Array.from(text).length;
  for (const [chars, size] of sizes) if (n <= chars) return size;
  return min;
};

// ---- built-in sample pictures, for examples and drafts without screenshots ----
const bar = (w: string, h: number, color: string, extra: React.CSSProperties = {}): React.CSSProperties => ({width: w, height: h, borderRadius: h / 2, background: color, ...extra});

export const Sample: React.FC<{name: string; frame: number}> = ({name, frame}) => {
  const {theme} = useBrand();
  const soft = mix(theme.bg, theme.ink, theme.dark ? 0.16 : 0.07);
  const line = theme.line;
  if (name === 'form') {
    return (
      <div style={{width: '100%', height: '100%', background: theme.surface, display: 'flex', justifyContent: 'center', alignItems: 'center'}}>
        <div style={{width: '58%', display: 'flex', flexDirection: 'column', gap: 26}}>
          <div style={bar('46%', 22, theme.ink)} />
          <div style={bar('70%', 12, soft)} />
          {[0, 1, 2].map((i) => (
            <div key={i} style={{display: 'flex', flexDirection: 'column', gap: 10}}>
              <div style={bar('24%', 10, soft)} />
              <div style={{height: 54, borderRadius: 14, border: `2px solid ${i === 1 ? theme.accent : line}`, background: theme.bg, display: 'flex', alignItems: 'center', padding: '0 18px',
                boxShadow: i === 1 ? `0 0 0 6px ${alpha(theme.accent, 0.16)}` : undefined}}>
                <div style={bar(`${30 + i * 14}%`, 12, i === 1 ? theme.ink : soft)} />
              </div>
            </div>
          ))}
          <div style={{height: 58, borderRadius: 16, background: theme.gradient, display: 'grid', placeItems: 'center', opacity: 0.6 + 0.4 * Math.abs(Math.sin(frame / 25))}}>
            <div style={bar('22%', 12, '#fff')} />
          </div>
        </div>
      </div>
    );
  }
  // dashboard
  const heights = [38, 62, 48, 80, 58, 92, 70, 84];
  return (
    <div style={{width: '100%', height: '100%', background: theme.bg, display: 'flex'}}>
      <div style={{width: '17%', background: theme.surface, borderRight: `2px solid ${line}`, padding: '5% 3%', display: 'flex', flexDirection: 'column', gap: 18}}>
        <div style={{...bar('60%', 18, theme.accent)}} />
        {[0, 1, 2, 3, 4].map((i) => <div key={i} style={bar(`${70 - i * 6}%`, 12, i === 1 ? theme.accent2 : soft)} />)}
      </div>
      <div style={{flex: 1, padding: '3.5% 4%', display: 'flex', flexDirection: 'column', gap: 24}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={bar('26%', 22, theme.ink)} />
          <div style={{width: 44, height: 44, borderRadius: '50%', background: theme.gradient}} />
        </div>
        <div style={{display: 'flex', gap: 22}}>
          {[theme.accent, theme.accent2, theme.accent].map((c, i) => (
            <div key={i} style={{flex: 1, borderRadius: 20, background: theme.surface, border: `2px solid ${line}`, padding: '5% 6%', display: 'flex', flexDirection: 'column', gap: 14}}>
              <div style={bar('40%', 10, soft)} />
              <div style={bar(`${50 + i * 10}%`, 26, c, {opacity: 0.9})} />
            </div>
          ))}
        </div>
        <div style={{flex: 1, borderRadius: 22, background: theme.surface, border: `2px solid ${line}`, padding: '3% 4%', display: 'flex', alignItems: 'flex-end', gap: '3%'}}>
          {heights.map((h, i) => {
            const grow = interpolateSafe(frame, i * 3, 24);
            return <div key={i} style={{flex: 1, height: `${h * grow}%`, borderRadius: 10, background: i === 5 ? theme.gradient : mix(theme.surface, theme.accent, 0.28 + (i % 3) * 0.1)}} />;
          })}
        </div>
      </div>
    </div>
  );
};

const interpolateSafe = (frame: number, at: number, dur: number) => progress(frame, at, dur);
