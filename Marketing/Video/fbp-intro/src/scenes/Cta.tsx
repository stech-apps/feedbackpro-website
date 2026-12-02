import React from 'react';
import {AbsoluteFill, useCurrentFrame} from '../engine';
import {reveals} from '../timeline';
import type {CtaScene} from '../types';
import {alpha} from '../theme';
import {BrandBackground, fitSize, Icon, Logo, progress, rise, useBrand, useLayout} from '../ui';
import type {SceneProps} from './common';

export const Cta: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme, brand} = useBrand();
  const {wide, tall} = useLayout();
  const scene = plan.scenes[index].scene as CtaScene;
  const [titleAt, urlAt] = reveals(plan, index);
  // A logo that already spells the name (a wordmark) is not repeated as a heading: the tagline takes its place.
  const wordmark = !!brand.logo && !brand.logoIsMark;
  const title = scene.title ?? (wordmark && brand.tagline ? brand.tagline : brand.name);
  const url = scene.url ?? brand.url;
  const subtitle = scene.subtitle ?? (wordmark && !scene.title ? undefined : brand.tagline);
  const size = fitSize(title, wide ? [[14, 130], [26, 104], [44, 84]] : [[12, 118], [22, 96], [40, 78]], 62);
  const pill = progress(frame, urlAt, 20);
  const glow = 0.5 + 0.5 * Math.sin((frame - urlAt) / 14);

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} tone="tinted" />
      <AbsoluteFill style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: wide ? 34 : 40, padding: '0 90px', paddingBottom: tall ? 120 : 60, textAlign: 'center'}}>
        <div style={{...rise(frame, titleAt, 20, 22), transform: `scale(${0.7 + 0.3 * progress(frame, titleAt, 24)}) translateY(${(1 - progress(frame, titleAt, 24)) * 20}px)`}}>
          <Logo size={wide ? 120 : 130} />
        </div>
        <div style={{fontFamily: theme.font.display, fontWeight: 700, fontSize: size, lineHeight: 1.05, letterSpacing: '-0.045em', color: theme.ink, textWrap: 'balance', maxWidth: wide ? 1500 : 900, ...rise(frame, titleAt + 4, 30, 24)}}>
          {title}
        </div>
        {subtitle && <div style={{fontFamily: theme.font.text, fontSize: wide ? 42 : 40, lineHeight: 1.3, color: theme.muted, maxWidth: wide ? 1200 : 860, ...rise(frame, titleAt + 10, 24, 22)}}>{subtitle}</div>}
        {url && (
          <div style={{marginTop: 18, opacity: pill, transform: `translateY(${(1 - pill) * 30}px) scale(${0.9 + 0.1 * pill})`, display: 'flex', alignItems: 'center', gap: 20,
            background: theme.gradient, color: theme.onAccent, borderRadius: {pill: 999, rounded: 18, square: 8}[brand.buttonShape ?? 'pill'], padding: wide ? '26px 54px' : '24px 48px',
            boxShadow: `0 ${18 + glow * 10}px ${44 + glow * 20}px ${alpha(theme.accent, 0.38 + glow * 0.12)}`}}>
            <span style={{fontFamily: theme.font.text, fontWeight: 600, fontSize: wide ? 46 : 42, letterSpacing: '-0.01em'}}>{scene.button ?? url}</span>
            <Icon name="arrow" size={wide ? 44 : 40} stroke={2.6} />
          </div>
        )}
        {url && scene.button && <div style={{fontFamily: theme.font.text, fontSize: 34, color: theme.muted, opacity: pill}}>{url}</div>}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
