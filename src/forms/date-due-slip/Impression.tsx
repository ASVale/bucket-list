import type { SkTypeface } from '@shopify/react-native-skia';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { memo, use, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { stamp } from '../shared/dates';
import { useSheet } from '../shared/sheets';
import { useSharedTypeface } from '../shared/typeface';
import { crooked, dateSheet, finishedSheet, inkFor, loanSheet } from './draw/ink';
import type { Sheet } from './draw/sheet';
import type { SlipMetrics } from './metrics';
import { colour } from './palette';
import { SheetImage } from './SheetImage';
import { SlipWordsContext } from './wording';

/** Null while it is on its way; 'plain' if it never came, for ordinary text. */
export type Face = SkTypeface | 'plain' | null;

/** The figures on the date bands, for drawing with. */
export function useStampFace(): Face {
  const loaded = useSharedTypeface(CourierPrime_700Bold);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (loaded) return;
    const timer = setTimeout(() => setLate(true), 2500);
    return () => clearTimeout(timer);
  }, [loaded]);
  return loaded ?? (late ? 'plain' : null);
}

interface Place {
  x: number;
  y: number;
  turn: number;
}

/** The words of a stamp in the middle of the space they are given, in plain type. */
function Set({ text, size, tone, x, y, turn }: Place & { text: string; size: number; tone: string }) {
  const [w, h] = [text.length * size * 0.6 + 20, size * 1.2];
  return (
    <View style={[styles.point, { transform: [{ translateX: x }, { translateY: y }, { rotate: `${turn}deg` }] }]}>
      <Text
        allowFontScaling={false}
        // Capitals sit a little above the middle of their line.
        style={[styles.plain, { left: -w / 2, top: size * 0.07 - h / 2, width: w, fontSize: size, lineHeight: h, color: tone }]}>
        {text}
      </Text>
    </View>
  );
}

/** Centres a sheet in the space it is given, over whatever stands in until it is there. */
function Centred({ sheet, x, y, turn, children }: Place & { sheet: Sheet; children?: React.ReactNode }) {
  const inked = useSheet(sheet) !== '';
  return (
    <>
      {inked ? null : children}
      <View style={[styles.point, { transform: [{ translateX: x }, { translateY: y }, { rotate: `${turn}deg` }] }]}>
        <SheetImage sheet={sheet} x={-sheet.w / 2} y={-sheet.h / 2} />
      </View>
    </>
  );
}

/** Ink still wet on the paper: the heavier image of the same stamp. */
function Wet({ soak, children }: { soak: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, soak.get()),
    transform: [{ scale: 1 + soak.get() * 0.012 }],
  }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** The date in the "Returned" column. */
export const DateStamp = memo(function DateStamp({ face, id, iso, deep, soak, metrics }: {
  face: Face;
  id: string;
  iso: string | undefined;
  /** It was leant on rather than tapped. */
  deep?: boolean;
  /** Given while the ink is wet. */
  soak?: SharedValue<number>;
  metrics: SlipMetrics;
}) {
  const size = metrics.stampSize;
  const { undated } = use(SlipWordsContext);
  // Something ticked without a date still came back.
  const text = stamp(iso) || undated;
  const at = crooked(id, 2.6 * metrics.s);
  const typed = <Set text={text} size={size} tone={inkFor(id)} {...at} />;
  if (!face || face === 'plain') return typed;
  return (
    <>
      <Centred sheet={dateSheet(face, id, text, size, deep ? 2 : 1)} {...at}>{typed}</Centred>
      {soak ? (
        <Wet soak={soak}>
          <Centred sheet={dateSheet(face, id, text, size, 2)} {...at} />
        </Wet>
      ) : null}
    </>
  );
});

/** The red "ON LOAN" in the row of the next one up. */
export function OnLoan({ face, fresh, metrics }: {
  face: Face;
  /** Just became the next one: stamp it on, rather than having it there. */
  fresh: boolean;
  metrics: SlipMetrics;
}) {
  const reduced = useReducedMotion();
  const down = useSharedValue(fresh ? 0 : 1);
  useEffect(() => {
    if (!fresh) return;
    down.set(withDelay(reduced ? 0 : 520, withTiming(1, { duration: reduced ? 160 : 130, easing: Easing.in(Easing.cubic) })));
  }, [down, fresh, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, down.get() * 1.4),
    transform: [{ scale: reduced ? 1 : 1.5 - down.get() * 0.5 }],
  }));
  const { next } = use(SlipWordsContext);
  const size = metrics.stampSize * 0.86;
  const at = { x: 0, y: 0, turn: -4 };
  const typed = <Set text={next} size={size} tone={colour.loan} {...at} />;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      {!face || face === 'plain' ? typed : <Centred sheet={loanSheet(face, size, next)} {...at}>{typed}</Centred>}
    </Animated.View>
  );
}

/** Three quarters of the way across, twelve letters. */
export const finishedSize = (m: SlipMetrics) => Math.min(34, (m.slip.width * 0.74) / (12 * 0.6));

/** Struck across the foot of the slip once nothing is left to read. */
export function Finished({ face, fresh, metrics }: { face: Face; fresh: boolean; metrics: SlipMetrics }) {
  const reduced = useReducedMotion();
  const drop = useSharedValue(fresh && !reduced ? 1 : 0);
  useEffect(() => {
    drop.set(withDelay(420, withTiming(0, { duration: 150, easing: Easing.in(Easing.cubic) })));
  }, [drop]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - drop.get(),
    transform: [{ rotate: '-7deg' }, { scale: 1 + drop.get() * 0.6 }],
  }));
  const { finished } = use(SlipWordsContext);
  if (!face || face === 'plain') return null;
  const sheet = finishedSheet(face, finishedSize(metrics), finished);
  return (
    <Animated.View style={[styles.point, style]}>
      <SheetImage sheet={sheet} x={-sheet.w / 2} y={-sheet.h / 2} />
    </Animated.View>
  );
}

/** The mark out of ten, in pen. Written in front of you the first time. */
export function PenMark({ score, metrics }: { score: number | undefined; metrics: SlipMetrics }) {
  const reduced = useReducedMotion();
  const given = score !== undefined;
  // Whether it was already there when the row came into view.
  const written = useSharedValue(given ? 1 : 0);
  useEffect(() => {
    if (!given) written.set(0);
    else if (written.get() < 1) {
      written.set(withDelay(420, withTiming(1, { duration: reduced ? 1 : 460, easing: Easing.inOut(Easing.quad) })));
    }
  }, [given, reduced, written]);
  const width = metrics.columns.mark + 8;
  const style = useAnimatedStyle(() => ({ width: written.get() * width }));
  if (!given) return <View style={styles.unmarked} />;
  // "9", not "9.0": nobody writes the nought.
  const text = Number.isInteger(score) ? String(score) : score.toFixed(1);
  const size = Math.max(21 * metrics.s, Math.min(21 * metrics.s * metrics.text, width / (text.length * 0.46)));
  return (
    <Animated.View style={[styles.written, style]}>
      <Text allowFontScaling={false} numberOfLines={1} style={[styles.pen, { width, fontSize: size, lineHeight: size * 1.4 }]}>
        {text}
      </Text>
    </Animated.View>
  );
}

/** The paper gives when something lands on it. */
export const thump = (jolt: SharedValue<number>, by = 1) =>
  jolt.set(withSequence(withTiming(by, { duration: 32 }), withSpring(0, { damping: 9, stiffness: 420, mass: 0.6 })));

const styles = StyleSheet.create({
  point: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  plain: { position: 'absolute', fontFamily: font.courier.bold, textAlign: 'center', opacity: 0.85 },
  unmarked: { width: 11, height: 1.4, borderRadius: 1, backgroundColor: colour.pencil, opacity: 0.6, transform: [{ rotate: '-6deg' }] },
  written: { overflow: 'hidden', position: 'absolute', left: -4 },
  pen: { fontFamily: font.caveat.bold, color: colour.pen, textAlign: 'center', transform: [{ rotate: '-5deg' }] },
});
