import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from './engine';
import {buildCaptions, Plan} from './timeline';
import {isRtl} from './shared/words.mjs';
import {mix} from './theme';
import type {Video} from './types';
import {clamp, useBrand, useLayout} from './ui';

/** Burned-in captions: short phrases, the spoken word lit. Most social video is watched muted. */
export const Captions: React.FC<{plan: Plan; video: Video}> = ({plan, video}) => {
  const frame = useCurrentFrame();
  const {theme} = useBrand();
  const {wide, tall} = useLayout();
  const opts = video.captions ?? {};
  const chunks = useMemo(() => buildCaptions(plan, wide ? opts.maxWordsWide ?? 8 : opts.maxWordsNarrow ?? 5), [plan, wide, opts.maxWordsWide, opts.maxWordsNarrow]);
  const chunk = chunks.find((c) => frame >= c.from && frame < c.to);
  if (!chunk) return null;
  const inP = interpolate(frame, [chunk.from, chunk.from + 4], [0, 1], clamp);
  const outP = interpolate(frame, [chunk.to - 4, chunk.to], [0, 1], clamp);
  const rtl = isRtl(chunk.words.map((w) => w.text).join(' '));
  const top = opts.position === 'top';
  const lit = mix(theme.accent, '#FFFFFF', 0.55);
  return (
    <AbsoluteFill style={{justifyContent: top ? 'flex-start' : 'flex-end', alignItems: 'center', paddingBottom: top ? 0 : wide ? 40 : tall ? 230 : 56, paddingTop: top ? (tall ? 170 : 56) : 0, pointerEvents: 'none'}}>
      <div dir={rtl ? 'rtl' : 'ltr'} style={{
        maxWidth: wide ? 1400 : 940, boxSizing: 'border-box', padding: '12px 28px 14px', borderRadius: 18, background: 'rgba(16,20,36,.86)',
        fontFamily: theme.font.text, fontWeight: 600, fontSize: wide ? 40 : 42, lineHeight: 1.32, letterSpacing: rtl ? 0 : '-0.01em', textAlign: 'center',
        opacity: inP * (1 - outP), transform: `translateY(${(1 - inP) * 8}px)`, boxShadow: '0 12px 30px rgba(10,12,24,.3)',
      }}>
        {chunk.words.map((w, i) => {
          const spoken = frame >= w.from;
          const current = spoken && frame < w.to + 2;
          return (
            <span key={i} style={{color: current ? lit : spoken ? '#FFFFFF' : 'rgba(255,255,255,.5)'}}>
              {w.text}{i < chunk.words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
