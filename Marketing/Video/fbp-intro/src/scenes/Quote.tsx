import React from 'react';
import {AbsoluteFill, useCurrentFrame} from '../engine';
import type {QuoteScene} from '../types';
import {isRtl} from '../shared/words.mjs';
import {alpha} from '../theme';
import {BrandBackground, fitSize, rise, useBrand, useLayout} from '../ui';
import {SceneProps, useMargins} from './common';

export const Quote: React.FC<SceneProps> = ({plan, index}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {wide} = useLayout();
  const m = useMargins();
  const scene = plan.scenes[index].scene as QuoteScene;
  const rtl = isRtl(scene.quote);
  const size = fitSize(scene.quote, wide ? [[60, 68], [110, 58], [170, 50]] : [[50, 70], [90, 58], [150, 48]], 42);

  return (
    <AbsoluteFill>
      <BrandBackground frame={frame} tone="tinted" />
      <div style={{position: 'absolute', left: m.x, right: m.x, top: m.top, bottom: m.bottom, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 40}}>
        <div style={{fontFamily: 'Georgia, serif', fontSize: 220, lineHeight: 0.6, height: 100, color: alpha(theme.accent, 0.55), ...rise(frame, 0, 20, 20)}}>“</div>
        <div dir={rtl ? 'rtl' : undefined} style={{fontFamily: theme.font.display, fontWeight: 600, fontSize: size, lineHeight: 1.18, letterSpacing: '-0.025em', color: theme.ink, maxWidth: wide ? 1400 : undefined, ...rise(frame, 6, 30, 24)}}>
          {scene.quote}
        </div>
        {(scene.author || scene.role) && (
          <div style={{display: 'flex', flexDirection: 'column', gap: 6, ...rise(frame, 22, 20, 20)}}>
            {scene.author && <div style={{fontFamily: theme.font.display, fontWeight: 650, fontSize: 38, color: theme.ink}}>{scene.author}</div>}
            {scene.role && <div style={{fontFamily: theme.font.text, fontSize: 30, color: theme.muted}}>{scene.role}</div>}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
