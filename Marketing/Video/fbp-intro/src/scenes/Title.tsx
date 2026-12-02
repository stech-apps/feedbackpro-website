import React from 'react';
import {AbsoluteFill, useCurrentFrame} from '../engine';
import {reveals} from '../timeline';
import type {TitleScene} from '../types';
import {isRtl} from '../shared/words.mjs';
import {alpha} from '../theme';
import {BrandBackground, fitSize, Logo, progress, rise, useBrand, useLayout} from '../ui';
import type {SceneProps} from './common';

// Rounded layers that turn slowly: a neutral stand-in for a product picture.
const Layers: React.FC<{frame: number; size: number}> = ({frame, size}) => {
  const {theme} = useBrand();
  const pop = progress(frame, 4, 30);
  return (
    <div style={{position: 'relative', width: size, height: size, opacity: pop, transform: `scale(${0.88 + 0.12 * pop})`}}>
      {[0, 1, 2].map((i) => {
        const inset = i * size * 0.11;
        return (
          <div key={i} style={{position: 'absolute', inset, borderRadius: size * 0.2, transform: `rotate(${Math.sin(frame / 70 + i) * 4 + (i - 1) * 7}deg)`,
            background: i === 2 ? theme.gradient : i === 1 ? theme.surface : theme.accentTint,
            border: i === 1 ? `2px solid ${theme.line}` : undefined,
            boxShadow: i === 2 ? `0 30px 70px ${alpha(theme.accent, 0.35)}` : theme.shadow.soft}} />
        );
      })}
    </div>
  );
};

export const Title: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme, brand} = useBrand();
  const {wide, tall} = useLayout();
  const scene = plan.scenes[index].scene as TitleScene;
  const [, subAt] = reveals(plan, index);
  const size = fitSize(scene.title, wide ? [[18, 120], [30, 100], [48, 84], [76, 68]] : [[14, 112], [24, 94], [40, 78], [70, 64]], 56);
  const rtl = isRtl(scene.title);

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} tone="tinted" />
      <div style={{position: 'absolute', left: wide ? 150 : 80, top: wide ? 90 : 90, display: 'flex', alignItems: 'center', gap: 18, ...rise(frame, 0, 12, 16)}}>
        <Logo size={wide ? 52 : 48} />
        {(!brand.logo || brand.logoIsMark) && <div style={{fontFamily: theme.font.display, fontWeight: 600, fontSize: 30, color: theme.ink}}>{brand.name}</div>}
      </div>
      <div style={wide
        ? {position: 'absolute', left: 150, top: 0, bottom: 40, width: 1000, display: 'flex', flexDirection: 'column', justifyContent: 'center'}
        : {position: 'absolute', left: 80, right: 80, top: tall ? 420 : 250, display: 'flex', flexDirection: 'column'}}>
        {scene.eyebrow && (
          <div style={{fontFamily: theme.font.text, fontWeight: 700, fontSize: 28, letterSpacing: '0.14em', textTransform: 'uppercase', color: theme.accent, marginBottom: 22, ...rise(frame, 0, 16, 16)}}>
            {scene.eyebrow}
          </div>
        )}
        <div dir={rtl ? 'rtl' : undefined} style={{fontFamily: theme.font.display, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: '-0.045em', color: theme.ink, textWrap: 'balance', ...rise(frame, 2, 40, 22)}}>
          {scene.title}
        </div>
        {scene.subtitle && (
          <div dir={rtl ? 'rtl' : undefined} style={{fontFamily: theme.font.text, fontWeight: 400, fontSize: wide ? 40 : 38, lineHeight: 1.3, color: theme.muted, marginTop: 34, maxWidth: wide ? 900 : undefined, ...rise(frame, subAt, 24, 20)}}>
            {scene.subtitle}
          </div>
        )}
      </div>
      {wide && (
        <div style={{position: 'absolute', right: 170, top: 0, bottom: 40, display: 'flex', alignItems: 'center'}}>
          <Layers frame={frame} size={520} />
        </div>
      )}
    </AbsoluteFill>
  );
};
