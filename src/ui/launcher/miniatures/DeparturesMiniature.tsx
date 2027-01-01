import IconPlaneDeparture from '@tabler/icons-react-native/IconPlaneDeparture';
import IconTrain from '@tabler/icons-react-native/IconTrain';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { boardWords } from '@/forms/departure-board/wording';
import { font } from '@/theme/fonts';

import { artUnit } from '../art/Words';
import { flapLines } from '../format';
import type { MiniatureProps } from '../types';

/** The narrowest flap a letter can still be read on. */
const NARROWEST = 8;

/** Countries: a split-flap board under the sign for departures (of trains, for a list of stations), the list's name on its flaps. Held down, they ripple. */
export function DeparturesMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const Sign = boardWords(collection).trains ? IconTrain : IconPlaneDeparture;
  const u = artUnit(width, height);
  const pad = Math.round(9 * u);
  const gap = 1.5;
  const inner = width - pad * 2;
  const signH = Math.round(21 * u);
  const room = height - pad * 2 - signH - 7 * u;
  const words = collection.title.toUpperCase().trim().replace(/\s+/g, ' ');
  const most = Math.max(9, Math.min(Math.floor(inner / (NARROWEST + gap)), Math.floor(inner / 13) + 4));
  const least = Math.min(most, Math.max(8, Math.floor(inner / 30)));
  // Two rows as soon as one would need small flaps; more only for a long name.
  const sets = [flapLines(words, 1, least, Math.min(most, least + 4)), ...[2, 3, 4].filter((rows) => rows === 2 || room / rows > 15).map((rows) => flapLines(words, rows, least, most))];
  const { lines, across } = sets.find((set) => set.lines.join(' ') === words) ?? sets[sets.length - 1];
  const tileW = (inner - gap * (across - 1)) / across;
  // The rows of a board are all one height, so where there is room there are blank ones above and below.
  const spare = Math.max(0, Math.floor(((room + gap) / (Math.min(48, tileW * 1.7) + gap) - lines.length) / 2 + 0.3));
  const rows = lines.length + spare * 2;
  const flapH = Math.min(52, (room - (rows - 1) * gap) / rows);
  const size = Math.min(flapH * 0.74, tileW / 0.64);
  const blank = (key: string) => (
    <View key={key} style={{ flexDirection: 'row', gap }}>
      {Array.from({ length: across }, (_, index) => <Leaf key={index} width={tileW} height={flapH} />)}
    </View>
  );

  return (
    <View style={[styles.board, { width, height, padding: pad }]}>
      <View style={[styles.sign, { height: signH }, ours && styles.second]}>
        <Sign size={signH * 0.76} color="#0B0B0C" strokeWidth={2.2} />
        <Svg width={signH * 0.6} height={signH * 0.6} viewBox="0 0 12 12"><Path d="M3 1.5H10.5V9M10.2 1.8L1.8 10.2" stroke="#0B0B0C" strokeWidth={2} fill="none" /></Svg>
      </View>
      <View style={[styles.rows, { height: room, gap }]}>
        {Array.from({ length: spare }, (_, row) => blank(`over${row}`))}
        {lines.map((line) => line.padStart(Math.floor((across + line.length) / 2))).map((line, row) => (
          <View key={row} style={{ flexDirection: 'row', gap }}>
            {Array.from({ length: across }, (_, index) => (
              <Flap key={index} letter={line[index] ?? ''} index={index + row} count={across + lines.length} width={tileW} height={flapH} size={size} press={press} />
            ))}
          </View>
        ))}
        {Array.from({ length: spare }, (_, row) => blank(`under${row}`))}
      </View>
      {/* Brackets the board hangs by. */}
      <View style={[styles.bracket, { left: width * 0.2 }]} />
      <View style={[styles.bracket, { right: width * 0.2 }]} />
    </View>
  );
}

/** A flap with nothing on it. */
function Leaf({ width, height }: { width: number; height: number }) {
  return (
    <View style={[styles.flap, { width, height }]}>
      <View style={[styles.flapTop, { height: height / 2 }]} />
      <View style={[styles.split, { top: height / 2 - 0.5 }]} />
    </View>
  );
}

function Flap(props: {
  letter: string;
  index: number;
  count: number;
  width: number;
  height: number;
  size: number;
  press: SharedValue<number>;
}) {
  const { letter, index, count, width, height, size, press } = props;
  const style = useAnimatedStyle(() => {
    // A dip that travels along the row as the press goes from 0 to 1.
    const at = press.get() * 1.6 - (index / count) * 0.6;
    const dip = at > 0 && at < 1 ? Math.sin(at * Math.PI) : 0;
    return { transform: [{ scaleY: 1 - dip * 0.85 }] };
  });
  return (
    <Animated.View style={[styles.flap, { width, height }, style]}>
      <View style={[styles.flapTop, { height: height / 2 }]} />
      <Text style={[styles.letter, { fontSize: size, lineHeight: height }]} allowFontScaling={false}>{letter.trim()}</Text>
      <View style={[styles.split, { top: height / 2 - 0.5 }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: {
    backgroundColor: '#0B0B0C',
    borderRadius: 7,
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: '#4A4A50',
    boxShadow: '3px 9px 15px rgba(30,24,14,0.4)',
  },
  second: { backgroundColor: '#6EE7A0' },
  sign: {
    backgroundColor: '#FFCC00',
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
  },
  rows: { justifyContent: 'center' },
  flap: {
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flapTop: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#2A2A2F' },
  letter: { fontFamily: font.spaceMono.bold, color: '#F2F2F2' },
  split: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#0B0B0C' },
  bracket: {
    position: 'absolute',
    top: -7,
    width: 16,
    height: 7,
    backgroundColor: '#8E8E93',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
});
