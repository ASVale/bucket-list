import { Text, type StyleProp, type TextStyle } from 'react-native';

import { FACES } from '../binding';
import { middle, type Face, type SetType } from '../typeset';

/** Room at each side of the measure, so that no letter that leans is clipped. */
const SLACK = 4;

/** Set type, put where it was worked out to go: `y` is the top of its first line. */
export function Lettering({ set, face, colour, x, y, width, align = 'left', style }: {
  set: SetType;
  face: Face;
  colour: string;
  x: number;
  y: number;
  width: number;
  align?: 'left' | 'center';
  style?: StyleProp<TextStyle>;
}) {
  const { size, lead, track, lines, height } = set;
  if (lines.length === 0) return null;
  // A tracked line ends in a space that would push a centred one to the left.
  const nudge = align === 'center' ? (track * size) / 2 : 0;
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={lines.length}
      style={[
        {
          position: 'absolute', left: x - SLACK + nudge, top: y + middle(face, size), width: width + SLACK * 2, height: height + size * 0.2,
          paddingHorizontal: SLACK - 1.5, textAlign: align, fontFamily: FACES[face], fontSize: size, lineHeight: size * lead,
          letterSpacing: track * size, color: colour, includeFontPadding: false, userSelect: 'none',
        },
        style,
      ]}>
      {lines.join('\n')}
    </Text>
  );
}
