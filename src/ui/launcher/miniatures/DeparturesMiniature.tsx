import IconPlaneDeparture from '@tabler/icons-react-native/IconPlaneDeparture';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useLettering } from '../art/Words';
import { fitSize, fitWords, flapLines, progressLine, shortProgress, textFact } from '../format';
import type { MiniatureProps } from '../types';

const PAD = 12;
const GAP = 2;
/** Room kept at the end of the row for the status flap. */
const STATUS = 68;
/** The narrowest flap a letter can still be read on. */
const NARROWEST = 8;
/** The size of the list's name on the sign, and what it shrinks to before it takes two lines. */
const NAME = { max: 18, min: 14, two: 13.5 };

/**
 * Countries: a strip of split-flap board. The large one has the list's name on
 * its sign and what is next on its flaps; the small one, and one with nothing
 * next, has the name itself on the flaps. Held down, the flaps ripple.
 */
export function DeparturesMiniature({ collection, stats, next, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const named = compact || !next;
  const narrow = compact && width < 200;
  const pad = compact ? 9 : PAD;
  const gap = compact ? 1.5 : GAP;
  const inner = width - pad * 2 - (named ? 0 : STATUS * k);
  const words = named ? collection.title : (textFact(next, 'board') ?? next.title);

  const progress = compact ? shortProgress(stats) : progressLine(stats, collection.wording);
  const signRoom = width - pad * 2 - 18 - 28 - progress.length * 7.1 * k - 8;
  const oneLine = fitSize(collection.title, signRoom, 0.56, 1, NAME.max * k);
  const two = !named && oneLine < NAME.min;
  const signH = (two ? 40 : narrow ? 24 : 30) * k;
  const twoSize = two ? fitWords(collection.title, signRoom, 0.56, NAME.two, NAME.two * k) : 0;

  const room = height - pad * 2 - signH - 7;
  const most = Math.max(9, Math.min(Math.floor(inner / (NARROWEST + gap)), Math.floor(inner / 13) + 4));
  // Two rows as soon as one would need small flaps; a third only for a long name.
  const least = Math.min(most, Math.max(8, Math.floor(inner / 23)));
  const single = flapLines(words, 1, least, Math.min(most, least + 4));
  const fits = single.lines[0] === words.toUpperCase().trim();
  const double = flapLines(words, 2, least, most);
  const whole = double.lines.join(' ') === words.toUpperCase().trim().replace(/\s+/g, ' ');
  const { lines, across } = fits ? single : whole || room < 40 ? double : flapLines(words, 3, least, most);
  const tileW = (inner - gap * (across - 1)) / across;
  const flapH = Math.min(38, (room - (lines.length - 1) * gap) / lines.length);
  const size = Math.min(19, flapH * 0.74, tileW / 0.64);

  return (
    <View style={[styles.board, { width, height, padding: pad }]}>
      <View style={[styles.sign, { height: signH }, narrow && styles.smallSign]}>
        <IconPlaneDeparture size={narrow ? 16 : 20} color="#0B0B0C" strokeWidth={2} />
        <Text
          style={[styles.title, named ? styles.departures : { fontSize: two ? twoSize : oneLine, lineHeight: two ? (twoSize / NAME.two) * 16 : 23 * k }]}
          allowFontScaling={named}
          maxFontSizeMultiplier={PAINTED}
          numberOfLines={two ? 2 : 1}>
          {named ? (narrow ? '' : 'Departures') : collection.title}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.progress} numberOfLines={1}>
          {progress}
        </Text>
      </View>
      <View style={styles.rows}>
        <View style={{ gap }}>
          {lines.map((line, row) => (
            <View key={row} style={{ flexDirection: 'row', gap }}>
              {Array.from({ length: across }, (_, index) => (
                <Flap
                  key={index}
                  letter={line[index] ?? ''}
                  index={index + row}
                  count={across + lines.length}
                  width={tileW}
                  height={flapH}
                  size={size}
                  press={press}
                />
              ))}
            </View>
          ))}
        </View>
        {named ? null : (
          <View style={[styles.status, { width: (STATUS - 8) * k }]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.statusText}>NEXT UP</Text>
          </View>
        )}
      </View>
      {/* Brackets the board hangs by. */}
      <View style={[styles.bracket, { left: width * 0.2 }]} />
      <View style={[styles.bracket, { right: width * 0.2 }]} />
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
  sign: {
    backgroundColor: '#FFCC00',
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
  },
  smallSign: { gap: 4, paddingHorizontal: 7, borderRadius: 3 },
  title: { flex: 1, fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 23, color: '#0B0B0C' },
  departures: { fontSize: 15, lineHeight: 20 },
  progress: { fontFamily: font.mono.medium, fontSize: 11.5, color: '#0B0B0C' },
  rows: { flexDirection: 'row' },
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
  status: {
    width: STATUS - GAP * 2,
    marginLeft: GAP * 2,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: { fontFamily: font.spaceMono.bold, fontSize: 12, color: '#FFCC00' },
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
