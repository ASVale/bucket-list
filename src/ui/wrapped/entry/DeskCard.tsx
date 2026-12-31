import IconX from '@tabler/icons-react-native/IconX';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { minTouch } from '../../tokens';
import type { Entry } from './entry';
import { putAway, usePutAway } from './putAway';
import { lap, Sign, signHeight } from './Sign';
import { useEntry } from './useEntry';

/** One length of wall, however wide the desk is. */
const WIDEST = 560;
const RAIL = { top: 8, height: 7 } as const;
/** The cord is let out so that the sign hangs in the middle of the wall under the rail. */
const CORD = 60;
const LETTERING = [font.barlow.semibold, font.playfair.boldItalic, font.baskerville.italic] as const;

/**
 * The way into Wrapped on the home desk, through December and January: a
 * length of the wall the story hangs on, with its sign on the picture rail.
 * Nothing at all outside the season, with nothing to tell, or once put away.
 * Brings its own bottom margin.
 */
export function DeskCard({ width }: { width: number }) {
  return <DeskCardView entry={useEntry()} width={width} />;
}

/** The same, told what to say. */
export function DeskCardView({ entry, width: room }: { entry: Entry; width: number }) {
  const { read, season } = usePutAway();
  // Known before the desk was drawn, it is simply there. Found out late, it makes room for itself.
  const [late] = useState(!read);
  if (!entry.desk || !entry.href || !read || season === entry.year) return null;
  return <Length key={entry.year} entry={entry} href={entry.href} width={Math.min(room, WIDEST)} opens={late} />;
}

function Length({ entry, href, width, opens }: { entry: Entry; href: string; width: number; opens: boolean }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const ready = useFontsReady(LETTERING);
  const [tall, setTall] = useState(0);
  /** Lying still, it is as tall as what is on it; moving, its place is given a height. */
  const [still, setStill] = useState(!opens);
  const shown = useSharedValue(opens ? 0 : 1);
  const swing = useSharedValue(reduced ? 0 : -4);

  const roomy = width >= 460;
  // The smallest phone: everything a little closer, so that nothing is cut short.
  const tight = width < 330;
  const signWidth = roomy ? 124 : tight ? 82 : 104;
  const signTall = signHeight(signWidth, 'plain', false, CORD);
  // The stud sits on the middle of the rail.
  const signTop = RAIL.top + RAIL.height / 2 - (7 * signWidth) / 252;
  const inset = roomy ? 24 : tight ? 12 : 16;

  useEffect(() => {
    // The sign settles on its cord once, as it does when the story opens.
    if (!reduced) swing.set(withSequence(tick(2.2, 620), tick(-1, 470), tick(0, 470)));
  }, [reduced, swing]);

  useEffect(() => {
    if (still || tall === 0) return;
    shown.set(reduced ? 1 : withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) }));
    // Not when it stops being still: that is it being put away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tall, reduced, shown]);

  const away = () => {
    haptic.tap();
    const done = () => putAway(entry.year);
    if (reduced) done();
    else {
      setStill(false);
      shown.set(
        withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, (finished) => {
          if (finished) scheduleOnRN(done);
        }),
      );
    }
  };

  const place = useAnimatedStyle(() => ({ height: tall * shown.value }));
  const lying = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 1.6),
    transform: [{ translateY: (1 - shown.value) * -20 }],
  }));
  const hung = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));

  return (
    <Animated.View style={[{ width }, still ? null : place]}>
      <Animated.View
        style={[styles.holder, still ? null : styles.measured, lying]}
        onLayout={({ nativeEvent }) => setTall(Math.ceil(nativeEvent.layout.height))}>
        <View style={styles.wall}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="lapEntryWall" cx="10%" cy="0%" r="115%">
                <Stop offset="0" stopColor={lap.wallLight} />
                <Stop offset="0.5" stopColor={lap.wall} />
                <Stop offset="1" stopColor={lap.wallDark} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#lapEntryWall)" />
          </Svg>
          <View style={styles.railShade} />
          <View style={styles.rail} />
          <View style={styles.railLight} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`The lap of honour. ${entry.heading}. ${entry.deskLine} ${entry.action ?? ''}`.trim()}
            onPress={() => {
              haptic.tap();
              router.push(href as Href);
            }}
            style={({ pressed }) => [
              styles.open,
              { minHeight: signTop + signTall + 12, paddingLeft: inset + signWidth + (roomy ? 22 : tight ? 12 : 16), opacity: pressed ? 0.86 : 1 },
              tight && styles.openTight,
            ]}>
            <Animated.View style={[styles.sign, { left: inset, top: signTop, width: signWidth }, hung]}>
              <Sign year={entry.year} width={signWidth} kind="plain" on="wall" rise={CORD} />
            </Animated.View>
            <Text style={[styles.over, tight && styles.overTight, { opacity: ready ? 1 : 0 }]} numberOfLines={1} maxFontSizeMultiplier={tight ? 1 : 1.2}>
              THE LAP OF HONOUR
            </Text>
            <Text style={[styles.title, roomy && styles.titleRoomy, tight && styles.titleTight, { opacity: ready ? 1 : 0 }]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {entry.heading}
            </Text>
            <Text style={[styles.line, roomy && styles.lineRoomy, { opacity: ready ? 1 : 0 }]} maxFontSizeMultiplier={1.25}>
              {entry.deskLine}
            </Text>
            <Svg width={30} height={12} viewBox="0 0 30 12" style={styles.arrow}>
              <Path d="M1 6H27.5M22.5 1.5L28 6L22.5 10.5" fill="none" stroke={lap.cream} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={entry.putAway}
            onPress={away}
            style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
            <IconX size={18} color={lap.pale} strokeWidth={2} />
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** One swing of the sign: a little past where it will rest, and back. */
const tick = (to: number, duration: number) => withTiming(to, { duration, easing: Easing.inOut(Easing.sin) });

const styles = StyleSheet.create({
  holder: { paddingBottom: 16 },
  // Measured where it lies, then its place opens to that height, or closes from it.
  measured: { position: 'absolute', left: 0, right: 0, top: 0 },
  wall: { borderRadius: 3, overflow: 'hidden', backgroundColor: lap.wall, boxShadow: '1px 5px 10px rgba(40,28,10,0.32)' },
  railShade: { position: 'absolute', left: 0, right: 0, top: RAIL.top + RAIL.height - 1, height: 6, backgroundColor: lap.railShade, opacity: 0.55 },
  rail: { position: 'absolute', left: 0, right: 0, top: RAIL.top, height: RAIL.height, backgroundColor: lap.rail },
  railLight: { position: 'absolute', left: 0, right: 0, top: RAIL.top, height: 1.5, backgroundColor: lap.railLight, opacity: 0.7 },
  open: { paddingTop: 27, paddingBottom: 14, paddingRight: 52, justifyContent: 'center' },
  openTight: { paddingRight: 44 },
  sign: { position: 'absolute', transformOrigin: 'top center' },
  over: { fontFamily: font.barlow.semibold, fontSize: 12.5, lineHeight: 15, letterSpacing: 2.6, color: lap.pale },
  overTight: { fontSize: 11, letterSpacing: 1.3 },
  title: { fontFamily: font.playfair.boldItalic, fontSize: 23, lineHeight: 29, color: lap.cream, marginTop: 1 },
  titleRoomy: { fontSize: 27, lineHeight: 34 },
  titleTight: { fontSize: 21, lineHeight: 26 },
  line: { fontFamily: font.baskerville.italic, fontSize: 13.5, lineHeight: 19, color: lap.pale, marginTop: 1 },
  lineRoomy: { fontSize: 15, lineHeight: 21 },
  arrow: { position: 'absolute', right: 16, bottom: 15 },
  close: { position: 'absolute', right: 2, top: RAIL.top + RAIL.height + 2, width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
});
