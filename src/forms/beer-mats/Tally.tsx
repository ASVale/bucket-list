import { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { C } from './palette';
import { seededFrom } from './seed';

/** Any more than this and they would be half way round it: `pencilled` writes the number instead. */
export const MOST = 20;

/**
 * How many times, kept the way a barman keeps it: strokes round the rim of the
 * mat, every fifth across the four before it.
 */
export const Tally = memo(function Tally({ times, size, id, pencil }: { times: number; size: number; id: string; /** On plain board, in pencil. */ pencil?: boolean }) {
  const d = useMemo(() => {
    const random = seededFrom(`${id}/tally`);
    const c = size / 2;
    const at = (angle: number, r: number) => `${(c + Math.cos(angle) * r * c).toFixed(1)} ${(c + Math.sin(angle) * r * c).toFixed(1)}`;
    const marks = Math.min(MOST, times);
    // Up the left-hand side, clear of the name and the date.
    const step = 0.115;
    const groups = Math.ceil(marks / 5);
    const wide = groups * 4 * step + (groups - 1) * 0.09;
    let from = Math.PI + wide / 2;
    const strokes: string[] = [];
    for (let i = 0; i < marks; i++) {
      const jog = () => (random() - 0.5) * 0.035;
      if (i % 5 === 4) {
        strokes.push(`M${at(from + step * 4.4, 0.965 + jog())}L${at(from + step * 0.4, 0.875 + jog())}`);
        from -= 0.09;
      } else {
        strokes.push(`M${at(from + jog(), 0.855 + jog())}L${at(from + jog(), 0.985 + jog())}`);
        from -= step;
      }
    }
    return strokes.join('');
  }, [id, size, times]);
  return (
    <Svg width={size} height={size} style={[StyleSheet.absoluteFill, styles.still]}>
      {pencil ? null : <Path d={d} stroke="#1D0F07" strokeOpacity={0.6} strokeWidth={size * 0.042} strokeLinecap="round" fill="none" />}
      <Path d={d} stroke={pencil ? C.pencil : '#FFF6DC'} strokeWidth={size * 0.02} strokeLinecap="round" fill="none" />
    </Svg>
  );
});

const styles = StyleSheet.create({ still: { pointerEvents: 'none' } });
