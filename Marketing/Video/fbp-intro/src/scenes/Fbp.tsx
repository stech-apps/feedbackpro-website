// FeedbackPro launch scenes: kinetic hook, logo reveal, app screen with camera + cursor, devices, client logos.
import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from '../engine';
import {cue, Plan, screenClicks} from '../timeline';
import {alpha} from '../theme';
import {clamp, ease, easeInOut, Icon, Logo, progress, useBrand, useLayout} from '../ui';
import type {SceneProps} from './common';

const FPS = 30;
const NAVY = '#00174B';
const BLUE_ON_NAVY = '#60A5FA'; // the site's dark-mode link blue
const TEAL = '#1093BB';
const FACE = ['#E5484D', '#F5862B', '#F4C430', '#8CC84B', '#2FA84F'];

// ---------- shared pieces ----------
export const Grid: React.FC<{dark?: boolean; frame: number; drift?: number}> = ({dark, frame, drift = 0.15}) => {
  const off = (frame * drift) % 48;
  return (
    <AbsoluteFill style={{background: dark ? NAVY : '#F2F6FF', overflow: 'hidden'}}>
      <AbsoluteFill style={{
        backgroundImage: dark
          ? 'linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px)'
          : 'linear-gradient(#BCC5E3 1px, transparent 1px), linear-gradient(90deg, #BCC5E3 1px, transparent 1px)',
        backgroundSize: '48px 48px', backgroundPosition: `${off}px ${off}px`, opacity: dark ? 1 : 0.32,
        WebkitMaskImage: 'radial-gradient(ellipse 80% 75% at 50% 45%, #000 35%, transparent 100%)',
        maskImage: 'radial-gradient(ellipse 80% 75% at 50% 45%, #000 35%, transparent 100%)',
      }} />
      <div style={{position: 'absolute', top: 0, right: 0, width: 1100, height: 700,
        background: `radial-gradient(ellipse at 70% 0%, ${dark ? 'rgba(37,99,235,0.22)' : 'rgba(37,99,235,0.07)'} 0%, transparent 70%)`}} />
    </AbsoluteFill>
  );
};

/** One face of the product's five-step smiley scale. mood 0 (unhappy) .. 4 (delighted). */
export const Face: React.FC<{mood: number; size: number; style?: React.CSSProperties}> = ({mood, size, style}) => {
  const curve = [-7, -4, 0, 5, 8][mood];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={style}>
      <circle cx="20" cy="20" r="19" fill={FACE[mood]} />
      <circle cx="20" cy="20" r="19" fill="url(#shine)" opacity=".35" />
      <defs><radialGradient id="shine" cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient></defs>
      <circle cx="14" cy="16" r="2.4" fill="#2B1B10" /><circle cx="26" cy="16" r="2.4" fill="#2B1B10" />
      {mood === 2
        ? <path d="M13 27 H27" stroke="#2B1B10" strokeWidth="2.6" strokeLinecap="round" />
        : <path d={`M12 ${26 - curve / 3} Q20 ${26 + curve} 28 ${26 - curve / 3}`} stroke="#2B1B10" strokeWidth="2.6" fill="none" strokeLinecap="round" />}
    </svg>
  );
};

const lineWords = (plan: Plan, index: number) =>
  plan.scenes[index].voices.map((v) => ({at: v.at, words: plan.lines[v.line].words.map((w) => ({text: w.text, start: v.at + Math.round(w.start * FPS)}))}));

const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '');

// ---------- 1. Hook: kinetic type on navy ----------
type HookScene = {highlight?: string[]; exitAt?: string};
export const Hook: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const scene = plan.scenes[index].scene as unknown as HookScene;
  const lines = lineWords(plan, index);
  const hi = new Set((scene.highlight ?? []).map(clean));
  const exit = scene.exitAt ? cue(plan, index, scene.exitAt) : Infinity;
  const leave = progress(frame, exit, 40, easeInOut);
  const total = plan.scenes[index].duration;
  const {width: VW, height: VH, wide, tall} = useLayout();
  const pad = wide ? 220 : 90;
  const fs = wide ? 112 : tall ? 104 : 92;

  // faces scattered around the type; they float, then walk off when the line says so
  const spots = [[180, 190, 0, 92], [1580, 160, 4, 120], [1700, 760, 2, 84], [260, 820, 1, 104], [930, 920, 3, 70], [1260, 110, 4, 64], [620, 120, 3, 58]];
  return (
    <AbsoluteFill>
      <Grid dark frame={frame} />
      {spots.map(([x0, y0, mood, size], i) => {
        const x = (x0 / 1920) * (VW - 120), y = tall ? (y0 < 540 ? 140 + y0 * 0.55 : VH - 260 - (1080 - y0) * 0.55) : (y0 / 1080) * VH;
        const appear = progress(frame, 6 + i * 4, 22);
        const bob = Math.sin(frame / 26 + i * 1.7) * 10;
        const dx = leave * (1400 + i * 90);
        return (
          <div key={i} style={{position: 'absolute', left: x + dx, top: y + bob, opacity: appear * (1 - leave * 0.9) * 0.95,
            transform: `scale(${0.5 + 0.5 * appear}) rotate(${Math.sin(frame / 40 + i) * 8 + leave * 30}deg)`, filter: `blur(${(1 - appear) * 6}px)`}}>
            <Face mood={mood} size={size} />
          </div>
        );
      })}
      <AbsoluteFill style={{justifyContent: 'center', padding: `0 ${pad}px`}}>
        {lines.map((ln, li) => {
          const next = lines[li + 1];
          const up = next ? progress(frame, next.at - 6, 20, easeInOut) : 0;
          const size = fs;
          return (
            <div key={li} style={{position: li === 0 ? 'relative' : 'absolute', left: li === 0 ? undefined : pad, right: li === 0 ? undefined : pad,
              fontFamily: theme.font.display, fontWeight: 800, fontSize: size, lineHeight: 1.04, letterSpacing: '-0.045em', color: '#fff', textWrap: 'balance',
              opacity: 1 - up * 1, transform: `translateY(${-up * 90}px) scale(${1 - up * 0.06})`, filter: `blur(${up * 8}px)`}}>
              {ln.words.map((w, wi) => {
                const p = progress(frame, w.start - 3, 14);
                const isHi = hi.has(clean(w.text));
                const struck = isHi && li === lines.length - 1 ? progress(frame, w.start + 8, 18) : 0;
                return (
                  <span key={wi} style={{display: 'inline-block', marginRight: '0.24em', opacity: p, transform: `translateY(${(1 - p) * 40}px)`, filter: `blur(${(1 - p) * 10}px)`,
                    color: isHi ? BLUE_ON_NAVY : '#fff', position: 'relative'}}>
                    {w.text}
                    {isHi && <span style={{position: 'absolute', left: 0, bottom: 6, height: 8, width: `${100 * (li === lines.length - 1 ? struck : progress(frame, w.start + 6, 16))}%`, background: BLUE_ON_NAVY, borderRadius: 4, opacity: 0.9}} />}
                  </span>
                );
              })}
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{background: '#fff', opacity: interpolate(frame, [total - 10, total], [0, 0], clamp)}} />
    </AbsoluteFill>
  );
};

// ---------- 2. Reveal: logo + tagline ----------
type RevealScene = {partA?: string; partB?: string; atA?: string; atB?: string};
export const Reveal: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {wide, tall} = useLayout();
  const scene = plan.scenes[index].scene as unknown as RevealScene;
  const aAt = scene.atA ? cue(plan, index, scene.atA) : 30;
  const bAt = scene.atB ? cue(plan, index, scene.atB) : 60;
  const wipe = progress(frame, 6, 34, easeInOut);
  const lift = progress(frame, aAt - 26, 22, easeInOut);
  const pa = progress(frame, aAt - 2, 18);
  const pb = progress(frame, bAt - 2, 18);
  const words = (t: string, p0: number, accent: string) => t.split(' ').map((w, i) => {
    const p = progress(frame, p0 + i * 3, 16);
    const isAcc = clean(w) === clean(accent);
    return <span key={i} style={{display: 'inline-block', marginRight: '0.24em', opacity: p, transform: `translateY(${(1 - p) * 30}px)`, filter: `blur(${(1 - p) * 8}px)`, color: isAcc ? theme.accent : NAVY}}>{w}</span>;
  });
  return (
    <AbsoluteFill>
      <Grid frame={frame} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', gap: wide ? 50 : 60, padding: wide ? 0 : '0 70px'}}>
        <div style={{transform: `translateY(${(1 - lift) * (wide ? 170 : tall ? 260 : 190)}px) scale(${1.3 - lift * 0.3 - (1 - wipe) * 0.08})`, clipPath: `inset(-10% ${100 - wipe * 100}% -10% 0)`}}>
          <Logo size={wide ? 140 : 120} />
        </div>
        <div style={{textAlign: 'center', fontFamily: theme.font.display, fontWeight: 800, fontSize: wide ? 92 : tall ? 88 : 76, letterSpacing: '-0.045em', lineHeight: 1.08, textWrap: 'balance'}}>
          <div style={{opacity: pa > 0 ? 1 : 0}}>{words('Collect feedback everywhere.', aAt - 2, 'everywhere.')}</div>
          <div style={{opacity: pb > 0 ? 1 : 0}}>{words('Act on it anywhere.', bAt - 2, '')}</div>
        </div>
        <div style={{display: 'flex', gap: 34}}>
          {[0, 1, 2, 3, 4].map((m) => {
            const p = progress(frame, bAt + 16 + m * 4, 16);
            return <div key={m} style={{opacity: p, transform: `translateY(${(1 - p) * 30}px) scale(${0.4 + 0.6 * p})`}}><Face mood={m} size={64} /></div>;
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- 3. Screen: app window with camera moves and a clicking cursor ----------
type Target = {x: number; y: number; label: string; at?: string; zoom?: number};
type ScreenScene = {src: string; aspect?: number; eyebrow?: string; title?: string; windowTitle?: string; targets?: Target[]; pullBack?: boolean};

const Cursor: React.FC<{press: number}> = ({press}) => (
  <svg width="46" height="46" viewBox="0 0 24 24" style={{transform: `scale(${1 - press * 0.18})`, transformOrigin: '4px 3px', filter: 'drop-shadow(0 6px 10px rgba(0,23,75,.35))'}}>
    <path d="M4 2.5 L19.5 12.6 L12.4 13.9 L16.3 21.2 L13.2 22.6 L9.4 15.2 L4.1 19.8 Z" fill={NAVY} stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

export const Screen: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {width: VW, height: VH, wide, tall} = useLayout();
  const scene = plan.scenes[index].scene as unknown as ScreenScene;
  const dur = plan.scenes[index].duration;
  const clicks = screenClicks(plan, index);
  const targets = scene.targets ?? [];

  const W = wide ? 1480 : VW - 70;
  const chrome = wide ? 50 : 40;
  const imgH = W / (scene.aspect ?? 2);
  const H = imgH + chrome;
  const left = (VW - W) / 2;
  const top = wide ? 1080 - H - 46 : tall ? (VH - H) / 2 + 40 : VH - H - 150;

  // camera states: identity, then one per target
  const cx = VW / 2, cy = wide ? 560 : VH / 2 + 20;
  const fit = (s: number, fx: number, fy: number) => {
    const hw = VW / 2 / s, hh = VH / 2 / s;
    const x0 = left + hw - 20, x1 = left + W - hw + 20, y0 = top + hh - 20, y1 = top + H - hh + 20;
    return {s, fx: x0 < x1 ? Math.min(x1, Math.max(x0, fx)) : left + W / 2, fy: y0 < y1 ? Math.min(y1, Math.max(y0, fy)) : top + H / 2};
  };
  const states = [{s: 1, fx: cx, fy: cy}, ...targets.map((t) => fit(t.zoom ?? 1.7, left + (t.x / 100) * W, top + chrome + (t.y / 100) * imgH))];
  let cam = states[0];
  states.slice(1).forEach((st, i) => {
    const p = progress(frame, clicks[i] - 24, 22, easeInOut);
    if (p > 0) cam = {s: cam.s + (st.s - cam.s) * p, fx: cam.fx + (st.fx - cam.fx) * p, fy: cam.fy + (st.fy - cam.fy) * p};
  });
  if (scene.pullBack !== false && targets.length) {
    const p = progress(frame, dur - 40, 30, easeInOut);
    cam = {s: cam.s + (1 - cam.s) * p, fx: cam.fx + (cx - cam.fx) * p, fy: cam.fy + (cy - cam.fy) * p};
  }
  // keep the camera from showing empty space past the window edges
  const toScreen = (x: number, y: number) => ({x: (x - cam.fx) * cam.s + cx, y: (y - cam.fy) * cam.s + cy});

  const enter = progress(frame, 0, 34, ease);
  const zoomed = Math.min(1, (cam.s - 1) / 0.25);

  // cursor path: from bottom right to each target
  const start = {x: left + W * 0.78, y: top + H + 60};
  let cur = start;
  targets.forEach((t, i) => {
    const goal = {x: left + (t.x / 100) * W, y: top + chrome + (t.y / 100) * imgH};
    const p = progress(frame, clicks[i] - 20, 18, easeInOut);
    if (p > 0) cur = {x: cur.x + (goal.x - cur.x) * p, y: cur.y + (goal.y - cur.y) * p + Math.sin(p * Math.PI) * -30};
  });
  const curS = toScreen(cur.x, cur.y);
  const lastClick = clicks.filter((c) => frame >= c - 2).pop();
  const press = lastClick === undefined ? 0 : Math.max(0, 1 - Math.abs(frame - lastClick - 1) / 4);
  const curVis = progress(frame, (clicks[0] ?? 40) - 34, 12) * (1 - progress(frame, dur - 30, 14));

  return (
    <AbsoluteFill>
      <Grid frame={frame} />
      {(scene.eyebrow || scene.title) && (
        <div style={{position: 'absolute', left: wide ? left : 70, right: wide ? undefined : 70, top: wide ? 58 : tall ? top - 250 : 110, opacity: (1 - progress(frame, (clicks[0] ?? 999) - 26, 12)) * progress(frame, 2, 18), transform: `translateY(${(1 - progress(frame, 2, 20)) * 20}px)`}}>
          {scene.eyebrow && <div style={{fontFamily: theme.font.text, fontWeight: 600, fontSize: 24, letterSpacing: '0.16em', textTransform: 'uppercase', color: theme.accent, marginBottom: 8}}>{scene.eyebrow}</div>}
          {scene.title && <div style={{fontFamily: theme.font.display, fontWeight: 800, fontSize: wide ? 64 : tall ? 72 : 60, letterSpacing: '-0.04em', color: NAVY, lineHeight: 1.05, textWrap: 'balance'}}>{scene.title}</div>}
        </div>
      )}
      <AbsoluteFill style={{transformOrigin: '0 0', transform: `translate(${cx}px, ${cy}px) scale(${cam.s}) translate(${-cam.fx}px, ${-cam.fy}px)`}}>
        <div style={{position: 'absolute', left, top, width: W, height: H, borderRadius: 16, overflow: 'hidden', background: '#FAFBFF', border: '1.5px solid #BCC5E3',
          boxShadow: '0 40px 90px rgba(0,23,75,.18), 0 8px 24px rgba(37,99,235,.10)',
          opacity: enter, transform: `perspective(2200px) translateY(${(1 - enter) * 140}px) rotateX(${(1 - enter) * 22}deg) scale(${0.9 + 0.1 * enter})`, transformOrigin: '50% 100%'}}>
          <div style={{height: chrome, display: 'flex', alignItems: 'center', gap: 9, padding: '0 22px', borderBottom: '1.5px solid #BCC5E3', background: '#FAFBFF'}}>
            {['#FF6B6B', '#FFC857', '#4ADE80'].map((c) => <div key={c} style={{width: 13, height: 13, borderRadius: '50%', background: c}} />)}
            {scene.windowTitle && (
              <div style={{marginLeft: 'auto', marginRight: 'auto', transform: 'translateX(-30px)', fontFamily: theme.font.text, fontSize: 19, color: '#3B4862', background: '#EBF0FA', borderRadius: 8, padding: '6px 22px', display: 'flex', alignItems: 'center', gap: 10}}>
                <Icon name="lock" size={16} stroke={2.4} color="#697890" />{scene.windowTitle}
              </div>
            )}
          </div>
          <Img src={staticFile(`media/${scene.src}`)} style={{width: W, height: imgH, display: 'block', objectFit: 'cover'}} />
        </div>
        {/* click rings in page space */}
        {targets.map((t, i) => {
          const p = interpolate(frame, [clicks[i], clicks[i] + 18], [0, 1], clamp);
          if (p <= 0 || p >= 1) return null;
          const x = left + (t.x / 100) * W, y = top + chrome + (t.y / 100) * imgH;
          return <div key={i} style={{position: 'absolute', left: x - 30, top: y - 30, width: 60, height: 60, borderRadius: '50%', border: `${3 / cam.s * 1.4}px solid ${theme.accent}`, opacity: 1 - p, transform: `scale(${0.3 + p * 1.3})`}} />;
        })}
      </AbsoluteFill>
      {/* labels and cursor in screen space */}
      {targets.map((t, i) => {
        const on = progress(frame, clicks[i] + 3, 14);
        const off = i < targets.length - 1 ? progress(frame, clicks[i + 1] - 22, 10) : progress(frame, dur - 34, 12);
        if (on <= 0 || off >= 1) return null;
        const pt = toScreen(left + (t.x / 100) * W, top + chrome + (t.y / 100) * imgH);
        const flip = pt.x > VW * 0.62;
        return (
          <div key={i} style={{position: 'absolute', top: pt.y + 34, [flip ? 'right' : 'left']: flip ? VW - pt.x + 10 : pt.x + 30, opacity: on * (1 - off),
            transform: `translateY(${(1 - on) * 16}px) scale(${0.9 + 0.1 * on})`, transformOrigin: flip ? '100% 0' : '0 0',
            background: NAVY, color: '#fff', fontFamily: theme.font.display, fontWeight: 700, fontSize: 32, letterSpacing: '-0.01em', padding: '14px 24px', borderRadius: 8,
            boxShadow: '0 18px 40px rgba(0,23,75,.28)', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 12}}>
            <span style={{width: 10, height: 10, borderRadius: '50%', background: BLUE_ON_NAVY}} />{t.label}
          </div>
        );
      })}
      <div style={{position: 'absolute', left: curS.x - 4, top: curS.y - 3, opacity: curVis}}><Cursor press={press} /></div>
    </AbsoluteFill>
  );
};

// ---------- 4. Devices: share it everywhere ----------
type Chip = {label: string; icon: string; at?: string};
type DevicesScene = {eyebrow?: string; title?: string; chips: Chip[]; tablet: string; phone: string};
const CHIP_ICONS: Record<string, React.ReactNode> = {
  qr: <g><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" /></g>,
  sms: <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1zM8 10h8M8 13h5" />,
  mail: <g><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></g>,
  chat: <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zM8.5 10.5c.5 2 2.5 4 4.5 4.5l1.2-1.2 2 1-.4 1.6c-3.6.3-7.9-4-7.6-7.6l1.6-.4 1 2z" />,
  tablet: <g><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M11 17h2" /></g>,
};

export const devicesCues = (plan: Plan, index: number) => {
  const scene = plan.scenes[index].scene as unknown as DevicesScene;
  return scene.chips.map((c, i) => (c.at ? cue(plan, index, c.at) : 20 + i * 12));
};

export const Devices: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const scene = plan.scenes[index].scene as unknown as DevicesScene;
  const at = devicesCues(plan, index);
  const {wide, tall} = useLayout();
  const L = wide
    ? {text: {left: 150, top: 200, width: 760}, title: 84, tab: {left: 1080, top: 150, w: 660, h: 660}, ph: {left: 930, top: 520, w: 400, h: 460}}
    : tall
      ? {text: {left: 80, top: 210, width: 920}, title: 84, tab: {left: 330, top: 820, w: 660, h: 660}, ph: {left: 90, top: 1160, w: 380, h: 460}}
      : {text: {left: 70, top: 70, width: 940}, title: 64, tab: {left: 470, top: 520, w: 470, h: 470}, ph: {left: 130, top: 600, w: 330, h: 400}};
  const t1 = progress(frame, 4, 30, ease);
  const t2 = progress(frame, 14, 30, ease);
  const float = (k: number) => Math.sin(frame / 34 + k) * 10;
  return (
    <AbsoluteFill>
      <Grid frame={frame} />
      <div style={{position: 'absolute', ...L.text}}>
        {scene.eyebrow && <div style={{fontFamily: theme.font.text, fontWeight: 600, fontSize: 24, letterSpacing: '0.16em', textTransform: 'uppercase', color: theme.accent, marginBottom: 14, ...{opacity: progress(frame, 0, 16)}}}>{scene.eyebrow}</div>}
        {scene.title && <div style={{fontFamily: theme.font.display, fontWeight: 800, fontSize: L.title, letterSpacing: '-0.045em', lineHeight: 1.02, color: NAVY, textWrap: 'balance', opacity: progress(frame, 2, 18), transform: `translateY(${(1 - progress(frame, 2, 20)) * 24}px)`}}>{scene.title}</div>}
        <div style={{display: 'flex', flexWrap: 'wrap', gap: wide ? 18 : 14, marginTop: wide ? 56 : 36}}>
          {scene.chips.map((c, i) => {
            const p = progress(frame, at[i] - 2, 16);
            const lit = frame >= at[i] && (i === scene.chips.length - 1 || frame < at[i + 1]);
            return (
              <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, padding: '18px 26px', borderRadius: 8, background: lit ? NAVY : '#FAFBFF', color: lit ? '#fff' : NAVY,
                border: `1.5px solid ${lit ? NAVY : '#BCC5E3'}`, boxShadow: lit ? '0 16px 36px rgba(0,23,75,.22)' : '0 1px 3px rgba(37,99,235,.06)',
                fontFamily: theme.font.display, fontWeight: 700, fontSize: wide || tall ? 32 : 28, opacity: p, transform: `translateY(${(1 - p) * 22}px) scale(${0.92 + 0.08 * p})`}}>
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={lit ? BLUE_ON_NAVY : TEAL} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{CHIP_ICONS[c.icon] ?? CHIP_ICONS.sms}</svg>
                {c.label}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{position: 'absolute', left: L.tab.left, top: L.tab.top + float(0), width: L.tab.w, height: L.tab.h, borderRadius: 16, overflow: 'hidden', boxShadow: '0 40px 90px rgba(0,23,75,.22)',
        opacity: t1, transform: `perspective(1800px) translateX(${(1 - t1) * 160}px) rotateY(${-12 + (1 - t1) * -16}deg)`}}>
        <Img src={staticFile(`media/${scene.tablet}`)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.08 - frame * 0.0004})`}} />
      </div>
      <div style={{position: 'absolute', left: L.ph.left, top: L.ph.top + float(2), width: L.ph.w, height: L.ph.h, borderRadius: 16, overflow: 'hidden', boxShadow: '0 40px 90px rgba(0,23,75,.28)', border: '6px solid #FAFBFF',
        opacity: t2, transform: `perspective(1800px) translateY(${(1 - t2) * 160}px) rotateY(${8}deg)`}}>
        <Img src={staticFile(`media/${scene.phone}`)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%'}} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- 5. Client logos ----------
type LogosScene = {eyebrow?: string; title?: string; logos: string[]};
export const Logos: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const scene = plan.scenes[index].scene as unknown as LogosScene;
  const n = scene.logos.length;
  const {wide, tall} = useLayout();
  const cols = wide ? 4 : tall ? 2 : 3;
  const [cw, ch] = wide ? [380, 200] : tall ? [440, 190] : [300, 160];
  const gap = 28;
  return (
    <AbsoluteFill>
      <Grid frame={frame} />
      <AbsoluteFill style={{alignItems: 'center', paddingTop: wide ? 120 : tall ? 220 : 80, textAlign: 'center', paddingLeft: 70, paddingRight: 70}}>
        {scene.eyebrow && <div style={{fontFamily: theme.font.text, fontWeight: 600, fontSize: 24, letterSpacing: '0.16em', textTransform: 'uppercase', color: theme.accent, opacity: progress(frame, 0, 16)}}>{scene.eyebrow}</div>}
        {scene.title && <div style={{marginTop: 14, fontFamily: theme.font.display, fontWeight: 800, fontSize: wide ? 76 : tall ? 80 : 62, lineHeight: 1.05, textWrap: 'balance', letterSpacing: '-0.045em', color: NAVY, opacity: progress(frame, 3, 18), transform: `translateY(${(1 - progress(frame, 3, 20)) * 24}px)`}}>{scene.title}</div>}
        <div style={{marginTop: wide ? 70 : 50, width: cols * cw + (cols - 1) * gap + 20, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap}}>
          {scene.logos.map((src, i) => {
            const p = progress(frame, 14 + i * 5, 20);
            return (
              <div key={i} style={{width: cw, height: ch, borderRadius: 8, background: '#FAFBFF', border: '1.5px solid #BCC5E3', boxShadow: '0 1px 3px rgba(37,99,235,.06)',
                display: 'grid', placeItems: 'center', opacity: p, transform: `translateY(${(1 - p) * 30 + Math.sin(frame / 40 + i) * 3}px) scale(${0.94 + 0.06 * p})`}}>
                <Img src={staticFile(`media/${src}`)} style={{width: cw - 70, height: ch - 44, objectFit: 'contain'}} />
              </div>
            );
          })}
        </div>
        <div style={{display: 'none'}}>{n}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
