import Svg, { Path } from 'react-native-svg';

import { colors } from '../tokens';
import { ICONS, type IconName } from './look';

export function Icon({ name, size = 22, colour = colors.ink, weight = 1.8 }: { name: IconName; size?: number; colour?: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICONS[name]} fill="none" stroke={colour} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
