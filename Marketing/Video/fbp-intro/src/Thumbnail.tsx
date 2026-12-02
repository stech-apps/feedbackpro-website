import React from 'react';
import {AbsoluteFill} from './engine';
import {isRtl} from './shared/words.mjs';
import type {Props} from './types';
import {BrandBackground, BrandProvider, fitSize, Logo, useBrand} from './ui';

const Cover: React.FC<Props> = ({video}) => {
  const {theme, brand} = useBrand();
  const firstTitle = video.scenes.find((s) => s.type === 'title');
  const text = video.title ?? (firstTitle?.type === 'title' ? firstTitle.title : brand.name);
  const size = fitSize(text, [[16, 150], [28, 124], [46, 100], [76, 80]], 66);
  return (
    <AbsoluteFill>
      <BrandBackground frame={30} tone="tinted" />
      <div style={{position: 'absolute', left: 150, top: 100, display: 'flex', alignItems: 'center', gap: 22}}>
        <Logo size={72} />
        {(!brand.logo || brand.logoIsMark) && <div style={{fontFamily: theme.font.display, fontWeight: 650, fontSize: 40, color: theme.ink}}>{brand.name}</div>}
      </div>
      <div dir={isRtl(text) ? 'rtl' : undefined} style={{position: 'absolute', left: 150, right: 150, top: 0, bottom: 0, display: 'flex', alignItems: 'center',
        fontFamily: theme.font.display, fontWeight: 700, fontSize: size, lineHeight: 1.02, letterSpacing: '-0.05em', color: theme.ink}}>
        {text}
      </div>
      <div style={{position: 'absolute', left: 150, bottom: 90, width: 220, height: 12, borderRadius: 6, background: theme.gradient}} />
    </AbsoluteFill>
  );
};

export const Thumbnail: React.FC<Props> = (props) => (
  <BrandProvider brand={props.video.brand}>
    <Cover {...props} />
  </BrandProvider>
);
