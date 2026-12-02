import React from 'react';
import {AbsoluteFill, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame} from '../engine';
import {reveals} from '../timeline';
import type {MediaScene} from '../types';
import {alpha, mix} from '../theme';
import {BrandBackground, progress, Sample, useBrand, useLayout} from '../ui';
import {Heading, SceneProps, useMargins} from './common';

const VIDEO = /\.(mp4|webm|mov|m4v)$/i;

const Picture: React.FC<{src: string; frame: number; fit: 'cover' | 'contain'}> = ({src, frame, fit}) => {
  if (src.startsWith('sample:')) return <Sample name={src.slice(7)} frame={frame} />;
  const url = staticFile(`media/${src}`);
  const style: React.CSSProperties = {width: '100%', height: '100%', objectFit: fit, display: 'block'};
  return VIDEO.test(src) ? <OffthreadVideo src={url} muted style={style} /> : <Img src={url} style={style} />;
};

export const Media: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {width, height, tall} = useLayout();
  const m = useMargins();
  const ps = plan.scenes[index];
  const scene = ps.scene as MediaScene;
  const at = reveals(plan, index);
  const kind = scene.frame ?? 'window';

  const areaW = width - m.x * 2;
  const areaH = height - m.top - m.bottom - (scene.title ? 120 : 0);
  let fw: number;
  let fh: number;
  if (kind === 'phone') {
    fh = Math.min(areaH, (areaW * 19.5) / 9);
    fw = (fh * 9) / 19.5;
  } else {
    const aspect = tall ? 1.05 : kind === 'none' ? 16 / 9 : 1.6;
    fw = Math.min(areaW, areaH * aspect);
    fh = fw / aspect;
  }
  const chrome = kind === 'window' ? 46 : 0;
  const innerH = fh - chrome;

  const enter = progress(frame, 2, 26);
  const [z0, z1] = scene.zoom ?? [1, 1.05];
  const zoom = interpolate(frame, [0, ps.duration], [z0, z1], {extrapolateRight: 'clamp'});
  const focus = scene.focus ?? {x: 50, y: 50};

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} tone="tinted" />
      <div style={{position: 'absolute', left: m.x, right: m.x, top: m.top, bottom: m.bottom, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 36}}>
        {scene.title && <Heading text={scene.title} frame={frame} align="center" />}
        <div style={{position: 'relative', width: fw, height: fh, flex: 'none', opacity: enter, transform: `translateY(${(1 - enter) * 40}px) scale(${0.96 + 0.04 * enter})`}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: kind === 'phone' ? fw * 0.13 : kind === 'none' ? 22 : 26, overflow: 'hidden',
            background: theme.surface, border: kind === 'phone' ? `10px solid ${theme.ink}` : `2px solid ${theme.line}`, boxShadow: theme.shadow.card, boxSizing: 'border-box'}}>
            {kind === 'window' && (
              <div style={{height: chrome, display: 'flex', alignItems: 'center', gap: 9, padding: '0 20px', background: theme.surface, borderBottom: `2px solid ${theme.line}`}}>
                {['#FF6B6B', '#FFC857', '#4ADE80'].map((c) => <div key={c} style={{width: 13, height: 13, borderRadius: '50%', background: c}} />)}
                {scene.windowTitle && <div style={{marginLeft: 16, fontFamily: theme.font.text, fontSize: 19, color: theme.muted}}>{scene.windowTitle}</div>}
              </div>
            )}
            <div style={{position: 'relative', width: '100%', height: kind === 'window' ? innerH - 4 : '100%', overflow: 'hidden'}}>
              <div style={{width: '100%', height: '100%', transform: `scale(${zoom})`, transformOrigin: `${focus.x}% ${focus.y}%`}}>
                <Picture src={scene.src} frame={frame} fit={scene.fit ?? 'cover'} />
              </div>
            </div>
          </div>
          {(scene.callouts ?? []).map((c, i) => {
            const p = progress(frame, at[i], 18);
            const left = c.x > 58;
            const px = (c.x / 100) * fw;
            const py = chrome + (c.y / 100) * (innerH - 4);
            const pulse = 1 + 0.35 * Math.max(0, Math.sin((frame - at[i]) / 9));
            return (
              <div key={i} style={{position: 'absolute', left: px, top: py, opacity: p}}>
                <div style={{position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: '50%', background: alpha(theme.accent, 0.28), transform: `scale(${pulse * 1.2})`}} />
                <div style={{position: 'absolute', left: -11, top: -11, width: 22, height: 22, borderRadius: '50%', background: theme.accent, border: '4px solid #fff', boxSizing: 'border-box', boxShadow: '0 4px 12px rgba(0,0,0,.25)'}} />
                <div style={{position: 'absolute', top: -30, [left ? 'right' : 'left']: 34, whiteSpace: 'nowrap', transform: `translateX(${(left ? 1 : -1) * (1 - p) * 20}px)`,
                  fontFamily: theme.font.display, fontWeight: 650, fontSize: 28, color: theme.onAccent, background: theme.dark ? mix(theme.accent, '#0B0F1E', 0.4) : theme.ink, borderRadius: 16, padding: '10px 20px', boxShadow: theme.shadow.soft}}>
                  {c.text}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
