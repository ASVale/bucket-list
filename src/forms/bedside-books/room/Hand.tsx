import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useGrown } from '../../engines/useGrown';
import { Lettering } from '../covers/Lettering';
import { C } from '../palette';
import { setType } from '../typeset';

/** A line or two in the owner's own hand, on the wall where nobody is meant to write. */
export function Hand({ lines, x, y, width, height = 50, size = 22, tilt = -3, most = 3, arrow }: {
  lines: string;
  x: number;
  y: number;
  width: number;
  height?: number;
  size?: number;
  tilt?: number;
  /** How many lines of it there may be. */
  most?: number;
  /** Towards what it is about. */
  arrow?: 'down';
}) {
  const grown = useGrown();
  const set = setType(lines, 'caveat', { width: width - 14, height: height * grown, lines: most, max: size * grown, min: 14, lead: 0.98 });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width, height: set.height + (arrow ? 34 : 4), transform: [{ rotate: `${tilt}deg` }] }}>
      <Lettering set={set} face="caveat" colour={C.pen} x={6} y={0} width={width - 12} />
      {arrow ? (
        <Svg width={60} height={32} style={{ position: 'absolute', left: Math.min(width - 64, set.width * 0.55), top: set.height - 1 }}>
          <Path d="M10 3C27 4 38 10 39 26M39.5 27.5C37 22.5 34.5 20.5 31 19M39 27C41 22 43 19.5 47 17" stroke={C.pen} strokeWidth={2.1} strokeLinecap="round" fill="none" />
        </Svg>
      ) : null}
    </View>
  );
}
