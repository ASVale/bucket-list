import { StyleSheet, Text, View, type DimensionValue, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { PLAIN } from '../a11y/textScale';
import { colors, space } from '../tokens';
import { LOGO, LOGO_BOX, LOGO_INKS, LOOP_MS, REST, WRITTEN, type LogoPiece } from './logo';

const WRITE = cubicBezier(0.3, 0.7, 0.3, 1);
/** Most things come sooner than this, and a logo that flashes past is worse than none. */
const HOLD_BACK_MS = 160;

const arrive = {
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
  animationDuration: 140,
  animationDelay: HOLD_BACK_MS,
  animationFillMode: 'backwards',
} as const;

/** One turn of a piece: not there, written, resting, gone. CSS animations, so they run on while the app is busy. */
function turn(piece: LogoPiece) {
  const [from, to] = WRITTEN[piece];
  const grown = (scale: number) => ({ transform: piece === 'handle' ? [{ scaleY: scale }] : [{ scaleX: scale }] });
  return {
    animationName: {
      '0%': { opacity: 0, ...grown(0.02) },
      [`${from}%`]: { opacity: 0, ...grown(0.02) },
      ...(piece === 'handle' ? { [`${from + 8}%`]: { opacity: 1, ...grown(1.12) } } : {}),
      [`${to}%`]: { opacity: 1, ...grown(1) },
      [`${REST}%`]: { opacity: 1, ...grown(1) },
      '100%': { opacity: 0, ...grown(1) },
    },
    animationDuration: LOOP_MS,
    animationDelay: HOLD_BACK_MS,
    animationFillMode: 'backwards' as const,
    animationIterationCount: 'infinite' as const,
    animationTimingFunction: WRITE,
  };
}

/** Where a piece grows from: the handle from the rim, the rest from their left. */
const origin = (piece: LogoPiece): ViewStyle => ({
  transformOrigin: piece === 'handle' ? ['50%', `${((372 - LOGO_BOX.y) / LOGO_BOX.size) * 100}%`, 0] : ['10%', '50%', 0],
});
const PIECES = LOGO.map(({ piece, strokes }) => ({ piece, strokes, at: origin(piece), turn: turn(piece) }));
const VIEW = `${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.size} ${LOGO_BOX.size}`;

/** The logo being written, over and over: what the app shows whenever it is waiting. Says nothing by itself. */
export function BucketMark({ size = 72, dark = false, style }: { size?: number; dark?: boolean; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const inks = LOGO_INKS[dark ? 'dark' : 'paper'];
  return (
    <Animated.View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[{ width: size, height: size }, still ? null : arrive, style]}>
      {PIECES.map(({ piece, strokes, at, turn: moving }) => {
        if (strokes.every(({ ink }) => inks[ink] === null)) return null;
        return (
          <Animated.View key={piece} style={[StyleSheet.absoluteFill, at, still ? null : moving]}>
            <Svg width={size} height={size} viewBox={VIEW}>
              {strokes.map(({ d, ink, width, open }) => {
                const colour = colors[inks[ink]!];
                return <Path key={d} d={d} fill={open ? 'none' : colour} stroke={width ? colour : 'none'} strokeWidth={width ?? 0} strokeLinecap="round" strokeLinejoin="round" />;
              })}
            </Svg>
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

interface LoadProps {
  /** What is being waited for: "Finding your groups". Read out, and written underneath unless `quiet`. */
  label: string;
  quiet?: boolean;
  size?: number;
  /** On something dark: paper lines and highlighter ticks. */
  dark?: boolean;
  /** Room to keep, so that the page does not jump when what was asked for comes. */
  height?: DimensionValue;
  /** Lettering that belongs to the page it is on. */
  words?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}

/** The logo in the middle of the room that is waiting to be filled. */
export function BucketLoad({ label, quiet = false, size = 84, dark = false, height, words, style }: LoadProps) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.room, height === undefined ? null : { minHeight: height }, style]}>
      <BucketMark size={size} dark={dark} />
      {quiet ? null : <Text maxFontSizeMultiplier={PLAIN} style={[styles.words, dark && styles.onDark, words]}>{label}</Text>}
    </View>
  );
}

/** One line of a page that is waiting: a small logo and what for. */
export function BucketLine({ label, dark = false, words, style }: Pick<LoadProps, 'label' | 'dark' | 'words' | 'style'>) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.line, style]}>
      <BucketMark size={30} dark={dark} />
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.words, styles.beside, dark && styles.onDark, words]}>{label}</Text>
    </View>
  );
}

/** A whole screen waiting, on its own colour. */
export function BucketScreen({ backdrop = colors.paper, ...load }: LoadProps & { backdrop?: string }) {
  return <BucketLoad size={112} {...load} style={[styles.fill, { backgroundColor: backdrop }, load.style]} />;
}

const styles = StyleSheet.create({
  room: { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.lg },
  fill: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  words: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.pencil, textAlign: 'center' },
  beside: { flexShrink: 1, textAlign: 'left' },
  onDark: { color: colors.card },
});
