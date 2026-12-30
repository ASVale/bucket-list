import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';

import { INTEREST_ART } from './interestArt';

const EDGE = 6.5;

/** A die-cut sticker, or the hole in the backing sheet once it is peeled off. */
export const InterestSticker = memo(function InterestSticker({
  id,
  size,
  peeled = false,
}: {
  id: string;
  size: number;
  peeled?: boolean;
}) {
  const layers = INTEREST_ART[id] ?? [];
  const cut = (colour: string) =>
    layers.map(([d, , width]) => (
      <Path
        key={d}
        d={d}
        fill={width ? 'none' : colour}
        stroke={colour}
        strokeWidth={(width ?? 0) + EDGE}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    ));
  return (
    <Svg width={size} height={size} viewBox="-3 -3 54 54">
      {peeled ? (
        <G opacity={0.75}>{cut('#E4DDCB')}</G>
      ) : (
        <>
          <G transform="translate(1 2.2)" opacity={0.22}>
            {cut('#3C2814')}
          </G>
          {cut('#FFFFFF')}
          {layers.map(([d, colour, width]) => (
            <Path
              key={d}
              d={d}
              fill={width ? 'none' : colour}
              stroke={width ? colour : 'none'}
              strokeWidth={width ?? 0}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </>
      )}
    </Svg>
  );
});
