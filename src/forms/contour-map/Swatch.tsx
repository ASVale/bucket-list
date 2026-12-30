import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';

import { ring, rings, strand } from './decode';
import { colour, css, tint } from './palette';
import type { Nest } from './sheet';

interface Small {
  edge: string;
  bands: { d: string; fill: string }[];
  waters: string;
  rivers: string;
}
const made = new Map<Nest, Small>();

/** The same hills with fewer lines: at this size all of them would be mud. */
function small(nest: Nest): Small {
  let one = made.get(nest);
  if (!one) {
    const step = Math.max(1, Math.round(nest.rings.length / 4));
    const flat = nest.rings.length <= 2;
    one = {
      edge: nest.edge.map(ring).join(''),
      bands: nest.rings.filter((_, i) => i % step === step - 1 || flat).map(([level, lines]) => ({ d: rings(lines), fill: flat ? '#BCD5A6' : css(tint(level)) })),
      waters: rings(nest.waters),
      rivers: nest.rivers.map(strand).join(''),
    };
    made.set(nest, one);
  }
  return one;
}

/** One nest on its own, for the index: its real outline, blank or painted. */
export const Swatch = memo(function Swatch({ nest, painted, size }: { nest: Nest; painted: boolean; size: number }) {
  const { edge, bands, waters, rivers } = small(nest);
  const reach = Math.max(nest.size[0], nest.size[1]) * 1.06;
  const pt = (reach * 2) / size;
  const line = painted ? colour.contour : '#8F8163';
  return (
    <Svg width={size} height={size} viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}>
      {painted ? <Path d={edge} fill={css(tint(0))} transform={`translate(${pt * 0.7} ${-pt * 0.5})`} /> : <Path d={edge} fill={colour.blank} />}
      <G fillRule="evenodd">
        {(painted || nest.rings.length > 2) && bands.map(({ d, fill }, i) => <Path key={i} d={d} fill={painted ? fill : 'none'} stroke={line} strokeWidth={pt * 0.5} />)}
      </G>
      {waters ? <Path d={waters} fill={painted ? colour.water : 'none'} stroke={painted ? colour.waterLine : line} strokeWidth={pt * 0.4} /> : null}
      {rivers && (painted || nest.rings.length > 2) ? <Path d={rivers} fill="none" stroke={painted ? colour.waterLine : line} strokeWidth={pt * 0.55} /> : null}
      <Path d={edge} fill="none" stroke={painted ? '#4F3B22' : '#7C6E53'} strokeWidth={pt * (painted ? 1 : 0.8)} strokeDasharray={painted || nest.rings.length <= 2 ? undefined : [pt * 2.2, pt * 1.6]} strokeLinejoin="round" />
    </Svg>
  );
});
