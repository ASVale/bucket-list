import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';

import { SheetImage } from '../shared/SheetImage';
import { flameSheet, glowSheet, steamSheet } from './draw/room';

/** Gas, alight, round a pan. `gas` is how far the knob is turned: 1 full on, 0 off. */
export const Flames = memo(function Flames({ x, y, r, gas, lit }: { x: number; y: number; r: number; gas: SharedValue<number>; lit: boolean }) {
  const still = useReducedMotion();
  const caught = useSharedValue(0);
  const lick = useSharedValue(0);
  useEffect(() => {
    if (!lit) {
      caught.set(withTiming(0, { duration: 140 }));
      return;
    }
    // It catches with a whoomph, and settles.
    caught.set(still ? withTiming(1, { duration: 160 }) : withDelay(180, withSpring(1, { damping: 9, stiffness: 190 })));
  }, [lit, still, caught]);
  useEffect(() => {
    if (still || !lit) return;
    lick.set(withRepeat(withSequence(
      withTiming(1, { duration: 130 }), withTiming(0.25, { duration: 170 }), withTiming(0.8, { duration: 110 }), withTiming(0, { duration: 190 }),
    ), -1));
    return () => lick.set(0);
  }, [lit, still, lick]);
  const one = useAnimatedStyle(() => {
    const on = caught.value * gas.value;
    return { opacity: Math.min(1, on * 1.4) * (1 - lick.value * 0.55), transform: [{ scale: 0.86 + 0.14 * on }, { rotate: `${lick.value * 1.6}deg` }] };
  });
  const two = useAnimatedStyle(() => {
    const on = caught.value * gas.value;
    return { opacity: Math.min(1, on * 1.4) * (0.4 + lick.value * 0.6), transform: [{ scale: 0.86 + 0.15 * on + lick.value * 0.012 }, { rotate: '5.3deg' }, { scaleX: -1 }] };
  });
  const glow = useAnimatedStyle(() => ({ opacity: Math.min(1, caught.value * gas.value) * (0.72 + lick.value * 0.16) }));
  const [flame, halo] = [flameSheet(r), glowSheet(r)];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[centred(x, y, halo.w), glow]}><SheetImage sheet={halo} first /></Animated.View>
      <Animated.View style={[centred(x, y, flame.w), one]}><SheetImage sheet={flame} /></Animated.View>
      <Animated.View style={[centred(x, y, flame.w), two]}><SheetImage sheet={flame} /></Animated.View>
    </View>
  );
});

export const centred = (x: number, y: number, size: number) => ({ position: 'absolute' as const, left: x - size / 2, top: y - size / 2, width: size, height: size });

/** Three wisps, one after another, for as long as it is hot. */
export function Steam({ x, y, size }: { x: number; y: number; size: number }) {
  if (useReducedMotion()) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Wisp x={x - size * 0.24} y={y - size * 0.12} which={0} wait={500} />
      <Wisp x={x + size * 0.04} y={y - size * 0.24} which={1} wait={1500} />
      <Wisp x={x + size * 0.27} y={y - size * 0.05} which={0} wait={2500} />
    </View>
  );
}

function Wisp({ x, y, which, wait }: { x: number; y: number; which: number; wait: number }) {
  const up = useSharedValue(0);
  useEffect(() => {
    up.set(withDelay(wait, withRepeat(withTiming(1, { duration: 3400, easing: Easing.out(Easing.quad) }), -1)));
    return () => up.set(0);
  }, [up, wait]);
  const style = useAnimatedStyle(() => {
    const t = up.value;
    return { opacity: Math.sin(Math.min(1, t) * Math.PI) * 0.55, transform: [{ translateY: 10 - t * 44 }, { translateX: Math.sin(t * 5) * 3 }, { scaleX: 0.7 + t * 0.6 }] };
  });
  const sheet = steamSheet(which);
  return <Animated.View style={[{ position: 'absolute', left: x - sheet.w / 2, top: y - sheet.h, width: sheet.w, height: sheet.h }, style]}><SheetImage sheet={sheet} /></Animated.View>;
}
