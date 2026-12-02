import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from '../engine';
import {reveals} from '../timeline';
import type {StatsScene} from '../types';
import {alpha} from '../theme';
import {BrandBackground, ease, fitSize, progress, useBrand, useLayout} from '../ui';
import {Heading, SceneProps, useMargins} from './common';

const format = (value: number, decimals: number) =>
  value.toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});

export const Stats: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {wide, tall, width} = useLayout();
  const row = !tall;
  const m = useMargins();
  const scene = plan.scenes[index].scene as StatsScene;
  const at = reveals(plan, index);
  const n = scene.items.length;
  const gap = 32;
  const cardW = row ? (width - m.x * 2 - gap * (n - 1)) / n : width - m.x * 2;

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} />
      <div style={{position: 'absolute', left: m.x, right: m.x, top: m.top, bottom: m.bottom, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 56}}>
        {scene.title && <Heading text={scene.title} frame={frame} />}
        <div style={{display: 'flex', flexDirection: row ? 'row' : 'column', gap, alignItems: 'stretch', justifyContent: 'center'}}>
          {scene.items.map((item, i) => {
            const p = progress(frame, at[i], 22);
            const count = interpolate(frame, [at[i], at[i] + 42], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease});
            const numeric = typeof item.value === 'number';
            const decimals = item.decimals ?? (Number.isInteger(item.value) ? 0 : 1);
            const shown = (n: number) => `${item.prefix ?? ''}${format(n, decimals)}${item.suffix ?? ''}`;
            const text = numeric ? shown((item.value as number) * count) : String(item.value);
            // Sized from the final text so the number does not change size while it counts up.
            const size = (wide || tall ? 1 : 0.58) * fitSize(numeric ? shown(item.value as number) : text, wide ? [[5, 150], [8, 118], [12, 92]] : [[5, 140], [8, 110], [12, 86]], 70);
            return (
              <div key={i} style={{
                width: cardW, boxSizing: 'border-box', borderRadius: 14, background: theme.surface, border: `2px solid ${theme.line}`, boxShadow: theme.shadow.card,
                padding: wide ? '64px 44px' : tall ? '44px 44px' : '40px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14,
                opacity: p, transform: `translateY(${(1 - p) * 40}px) scale(${0.95 + 0.05 * p})`,
              }}>
                <div style={{fontFamily: theme.font.display, fontWeight: 700, fontSize: size, lineHeight: 1, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums',
                  background: theme.gradient, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', paddingBottom: 6}}>
                  {text}
                </div>
                <div style={{fontFamily: theme.font.text, fontSize: wide || tall ? 34 : 26, lineHeight: 1.25, color: theme.muted}}>{item.label}</div>
                <div style={{height: 6, width: `${40 * p}%`, borderRadius: 3, background: alpha(theme.accent, 0.5), marginTop: 10}} />
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
