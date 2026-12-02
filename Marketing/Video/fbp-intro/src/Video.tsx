import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig} from './engine';
import {Captions} from './Captions';
import {Bullets} from './scenes/Bullets';
import {Cta} from './scenes/Cta';
import {Media} from './scenes/Media';
import {Quote} from './scenes/Quote';
import type {SceneProps} from './scenes/common';
import {Stats} from './scenes/Stats';
import {Steps} from './scenes/Steps';
import {Title} from './scenes/Title';
import {Devices, Hook, Logos, Reveal, Screen} from './scenes/Fbp';
import {alpha} from './theme';
import {buildPlan, TRANSITION} from './timeline';
import type {Props, Scene, TransitionKind} from './types';
import {BrandProvider, clamp, easeInOut, useBrand} from './ui';

const components: Record<Scene['type'], React.FC<SceneProps>> = {title: Title, bullets: Bullets, media: Media, stats: Stats, steps: Steps, quote: Quote, cta: Cta, hook: Hook, reveal: Reveal, screen: Screen, devices: Devices, logos: Logos};

const SceneFrame: React.FC<{kind: TransitionKind; outKind: TransitionKind; duration: number; children: React.ReactNode}> = ({kind, outKind, duration, children}) => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const {theme} = useBrand();
  const pIn = kind === 'none' ? 1 : interpolate(f, [0, TRANSITION], [0, 1], {...clamp, easing: easeInOut});
  const pOut = outKind === 'none' ? 0 : interpolate(f, [duration - TRANSITION, duration], [0, 1], {...clamp, easing: easeInOut});
  const radius = (pIn * Math.hypot(width, height)) / 2 + 2;

  const inStyle: React.CSSProperties = {};
  if (kind === 'ripple' && pIn < 1) inStyle.clipPath = `circle(${radius}px at 50% 50%)`;
  if (kind === 'zoom') { inStyle.opacity = pIn; inStyle.transform = `scale(${1.06 - 0.06 * pIn})`; }
  if (kind === 'slideUp' && pIn < 1) { inStyle.transform = `translateY(${(1 - pIn) * 100}%)`; inStyle.boxShadow = '0 -30px 80px rgba(10,14,40,.2)'; }
  if (kind === 'slideLeft' && pIn < 1) { inStyle.transform = `translateX(${(1 - pIn) * 100}%)`; inStyle.boxShadow = '-30px 0 80px rgba(10,14,40,.2)'; }

  const outStyle: React.CSSProperties = {};
  if (outKind === 'slideUp') outStyle.transform = `translateY(${-pOut * 22}%)`;
  if (outKind === 'slideLeft') outStyle.transform = `translateX(${-pOut * 22}%)`;
  if (outKind === 'zoom' || outKind === 'ripple') outStyle.transform = `scale(${1 + pOut * 0.05})`;

  return (
    <AbsoluteFill style={inStyle}>
      <AbsoluteFill style={{...outStyle, overflow: 'hidden'}}>{children}</AbsoluteFill>
      {kind === 'ripple' && pIn > 0 && pIn < 1 && (
        <div style={{position: 'absolute', left: width / 2 - radius, top: height / 2 - radius, width: radius * 2, height: radius * 2, borderRadius: '50%',
          boxShadow: `inset 0 0 0 ${10 * (1 - pIn) + 2}px ${alpha(theme.accent, 0.55 * (1 - pIn))}`}} />
      )}
    </AbsoluteFill>
  );
};

const Scenes: React.FC<Props> = ({video, vo, captions}) => {
  const plan = useMemo(() => buildPlan(video, vo), [video, vo]);
  const {theme} = useBrand();
  const showCaptions = captions && video.captions?.enabled !== false;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      {plan.scenes.map((s, i) => {
        const C = components[s.scene.type];
        return (
          <Sequence key={i} from={s.from} durationInFrames={s.duration} name={`${i + 1} ${s.scene.type}`}>
            <SceneFrame kind={s.transition} outKind={plan.scenes[i + 1]?.transition ?? 'none'} duration={s.duration}><C plan={plan} index={i} /></SceneFrame>
          </Sequence>
        );
      })}
      {showCaptions && <Captions plan={plan} video={video} />}
    </AbsoluteFill>
  );
};

export const MainVideo: React.FC<Props> = (props) => {
  return (
    <BrandProvider brand={props.video.brand}>
      <Scenes {...props} />
    </BrandProvider>
  );
};
