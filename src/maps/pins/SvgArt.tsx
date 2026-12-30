import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';

import type { PinArt } from './art';

/** The same pin artwork drawn by SVG, for cards and list rows. */
export const SvgArt = memo(function SvgArt({ art, size = 36 }: { art: PinArt; size?: number }) {
  return (
    <Svg width={size} height={size * 1.15} viewBox="-18 -23 38 43.7">
      <G rotation={art.tilt}>
        {art.layers.map((layer, index) => (
          <Path
            key={index}
            d={layer.d}
            fill={layer.fill ?? 'none'}
            stroke={layer.stroke ?? 'none'}
            strokeWidth={layer.strokeWidth ?? 1}
            strokeDasharray={layer.dash}
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity={layer.opacity ?? 1}
          />
        ))}
      </G>
    </Svg>
  );
});
