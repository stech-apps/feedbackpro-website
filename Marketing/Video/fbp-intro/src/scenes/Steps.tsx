import React from 'react';
import {AbsoluteFill, useCurrentFrame} from '../engine';
import {reveals} from '../timeline';
import type {StepsScene} from '../types';
import {isRtl} from '../shared/words.mjs';
import {alpha} from '../theme';
import {BrandBackground, Icon, progress, useBrand, useLayout} from '../ui';
import {Heading, SceneProps, useMargins} from './common';

export const Steps: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {wide} = useLayout();
  const m = useMargins();
  const scene = plan.scenes[index].scene as StepsScene;
  const at = reveals(plan, index);
  const n = scene.items.length;
  const active = at.reduce((acc, a, i) => (frame >= a ? i : acc), -1);
  const s = n <= 3 ? 1 : n === 4 ? 0.88 : 0.76;
  const circle = Math.round(84 * s);

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} tone="tinted" />
      <div style={{position: 'absolute', left: m.x, right: m.x, top: m.top, bottom: m.bottom, display: 'flex', flexDirection: wide ? 'row' : 'column', gap: wide ? 90 : 52, alignItems: wide ? 'center' : 'stretch'}}>
        {scene.title && <div style={{width: wide ? 560 : undefined, flex: 'none'}}><Heading text={scene.title} frame={frame} size={wide ? 72 : undefined} /></div>}
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 26 * s, justifyContent: 'center'}}>
          {scene.items.map((item, i) => {
            const p = progress(frame, at[i], 20);
            const on = i === active;
            const done = i < active;
            const rtl = isRtl(item.title);
            return (
              <div key={i} dir={rtl ? 'rtl' : undefined} style={{display: 'flex', alignItems: 'center', gap: 30 * s, opacity: p, transform: `translateX(${(1 - p) * (rtl ? -50 : 50)}px)`,
                background: theme.surface, borderRadius: 14, border: `2px solid ${on ? alpha(theme.accent, 0.7) : theme.line}`, padding: `${24 * s}px ${34 * s}px`,
                boxShadow: on ? `0 0 0 8px ${alpha(theme.accent, 0.12)}, ${theme.shadow.card}` : theme.shadow.soft}}>
                <div style={{flex: 'none', width: circle, height: circle, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  background: on || done ? theme.gradient : theme.accentTint, color: on || done ? theme.onAccent : theme.accent,
                  fontFamily: theme.font.display, fontWeight: 700, fontSize: 40 * s}}>
                  {done ? <Icon name="check" size={40 * s} stroke={3} /> : i + 1}
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 6 * s, minWidth: 0}}>
                  <div style={{fontFamily: theme.font.display, fontWeight: 650, fontSize: 44 * s, lineHeight: 1.15, letterSpacing: '-0.02em', color: theme.ink}}>{item.title}</div>
                  {item.text && <div style={{fontFamily: theme.font.text, fontSize: 30 * s, lineHeight: 1.3, color: theme.muted}}>{item.text}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
