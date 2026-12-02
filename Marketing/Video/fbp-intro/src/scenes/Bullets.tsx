import React from 'react';
import {AbsoluteFill, useCurrentFrame} from '../engine';
import {reveals} from '../timeline';
import type {BulletsScene} from '../types';
import {isRtl} from '../shared/words.mjs';
import {alpha} from '../theme';
import {BrandBackground, fitSize, Icon, progress, useBrand, useLayout} from '../ui';
import {Heading, SceneProps, useMargins} from './common';

const COLUMNS = [1, 1, 2, 3, 2, 3];

export const Bullets: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {wide, width} = useLayout();
  const m = useMargins();
  const scene = plan.scenes[index].scene as BulletsScene;
  const at = reveals(plan, index);
  const n = scene.items.length;
  const active = at.reduce((acc, a, i) => (frame >= a ? i : acc), -1);
  const cols = wide ? COLUMNS[n] ?? 3 : 1;
  const gap = wide ? 36 : 24;
  const longest = scene.items.reduce((a, it) => (it.title.length > a.length ? it.title : a), '');
  const titleSize = fitSize(longest, wide ? [[16, 54], [26, 46], [40, 40]] : [[24, 46], [40, 40]], 34);
  const cardW = wide ? (width - m.x * 2 - gap * (cols - 1)) / cols : width - m.x * 2;

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} />
      <div style={{position: 'absolute', left: m.x, right: m.x, top: m.top, bottom: m.bottom, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: wide ? 56 : 44}}>
        {scene.title && <Heading text={scene.title} frame={frame} />}
        <div style={{display: 'flex', flexWrap: 'wrap', gap, alignContent: 'center', direction: isRtl(scene.items.map((it) => it.title).join(' ')) ? 'rtl' : 'ltr'}}>
          {scene.items.map((item, i) => {
            const p = progress(frame, at[i], 22);
            const on = i === active;
            const rtl = isRtl(item.title);
            return (
              <div key={i} dir={rtl ? 'rtl' : undefined} style={{
                width: cardW, boxSizing: 'border-box', borderRadius: 14, background: theme.surface, padding: wide ? '44px 40px' : '32px 34px',
                border: `2px solid ${on ? alpha(theme.accent, 0.7) : theme.line}`,
                boxShadow: on ? `0 0 0 8px ${alpha(theme.accent, 0.12)}, ${theme.shadow.card}` : theme.shadow.soft,
                display: 'flex', flexDirection: wide ? 'column' : 'row', alignItems: wide ? 'flex-start' : 'center', gap: wide ? 24 : 28,
                opacity: p, transform: `translateY(${(1 - p) * 34}px) scale(${0.95 + 0.05 * p})`,
              }}>
                <div style={{flex: 'none', width: wide ? 84 : 84, height: wide ? 84 : 84, borderRadius: 12, display: 'grid', placeItems: 'center',
                  background: on ? theme.gradient : theme.accentTint, color: on ? theme.onAccent : theme.accent, transform: `scale(${0.7 + 0.3 * progress(frame, at[i] + 3, 16)})`}}>
                  <Icon name={item.icon ?? 'check'} size={44} stroke={2.2} />
                </div>
                <div style={{display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0}}>
                  <div style={{fontFamily: theme.font.display, fontWeight: 650, fontSize: titleSize, lineHeight: 1.15, letterSpacing: '-0.02em', color: theme.ink}}>{item.title}</div>
                  {item.text && <div style={{fontFamily: theme.font.text, fontSize: 32, lineHeight: 1.35, color: theme.muted}}>{item.text}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
