import React from 'react';
import type {Plan} from '../timeline';
import {fitSize, rise, useBrand, useLayout} from '../ui';
import {isRtl} from '../shared/words.mjs';

export type SceneProps = {plan: Plan; index: number};

/** Horizontal padding that keeps content inside the safe area of every format. */
export const useMargins = () => {
  const {wide, tall} = useLayout();
  return {x: wide ? 150 : 80, top: wide ? 110 : tall ? 170 : 100, bottom: wide ? 150 : tall ? 260 : 150};
};

/** A scene's own heading (the optional `title`). */
export const Heading: React.FC<{text: string; frame: number; at?: number; size?: number; align?: 'left' | 'center'}> = ({text, frame, at = 2, size, align = 'left'}) => {
  const {theme} = useBrand();
  const {wide} = useLayout();
  const fs = size ?? fitSize(text, wide ? [[26, 76], [44, 64], [70, 54]] : [[20, 70], [34, 60], [60, 50]], 44);
  return (
    <div dir={isRtl(text) ? 'rtl' : undefined} style={{fontFamily: theme.font.display, fontWeight: 700, fontSize: fs, lineHeight: 1.1, letterSpacing: '-0.03em',
      color: theme.ink, textAlign: align, textWrap: 'balance', ...rise(frame, at, 30, 20)}}>
      {text}
    </div>
  );
};
