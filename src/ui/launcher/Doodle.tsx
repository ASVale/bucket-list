import Svg, { Path } from 'react-native-svg';

import { colors } from '../tokens';
import { DOODLES, type Doodle as Name } from './cardLook';

/** A little pencil drawing of what a list is about. Decoration only. */
export function Doodle({ name, size, color = colors.pencil }: { name: Name; size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={DOODLES[name]}
        fill="none"
        stroke={color}
        strokeWidth={34 / size + 0.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
