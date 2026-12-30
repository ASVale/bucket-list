import { memo } from 'react';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { LEAF } from './palette';

export interface Shape {
  d: string;
  box: { x0: number; y0: number; x1: number; y1: number };
}

/**
 * A country's own outline, as it is on the poster: under leaf until it has
 * been rubbed, then the ink it was printed in.
 */
export const Outline = memo(function Outline({ shape, size, colour }: { shape: Shape; size: number; colour: string | null }) {
  const { box } = shape;
  const w = Math.max(box.x1 - box.x0, 1e-3);
  const h = Math.max(box.y1 - box.y0, 1e-3);
  const pad = Math.max(w, h) * 0.06;
  const line = Math.max(w, h) / size;
  return (
    <Svg width={size} height={size} viewBox={`${box.x0 - pad} ${box.y0 - pad} ${w + pad * 2} ${h + pad * 2}`} aria-hidden>
      <Defs>
        <LinearGradient id="wm-outline" x1="0" y1="0" x2="1" y2="0.6">
          {LEAF.map((stop, index) => (
            <Stop key={index} offset={index / (LEAF.length - 1)} stopColor={stop} />
          ))}
        </LinearGradient>
      </Defs>
      <Path d={shape.d} fill="rgba(0,0,0,0.4)" transform={`translate(${line * 1.2} ${line * 2})`} />
      <Path d={shape.d} fill={colour ?? 'url(#wm-outline)'} stroke="#0B1226" strokeWidth={line * 0.9} strokeLinejoin="round" />
    </Svg>
  );
});
