import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemView } from '@/core';

import { haptic } from '../shared/haptics';
import type { Box } from './layout';
import { face, fitName, leading } from './type';
import { C } from './palette';

const MS = 2350;
/** When the pen is put down, and when the name reaches the cast, as parts of the whole. */
const [WRITES, WRITTEN, RISES] = [0.2, 0.53, 0.64];
const inOut = Easing.inOut(Easing.cubic);

/**
 * It has ended. The name comes to the middle of a dark screen, "The End" is
 * written under it, and it rises to join the cast on the other tab. A tap
 * anywhere hurries it along.
 */
export function EndRoll({ item, from, to, screen, scale, onLanded }: {
  item: ItemView;
  /** Where its name stood. */
  from: Box;
  /** The tab it goes to. */
  to: Box;
  screen: Box;
  scale: number;
  onLanded(): void;
}) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  const landed = useRef(false);
  const width = Math.min(screen.w - 48, 520);
  const name = fitName(item.title, width, Math.round(46 * scale), 18, 4, 0.05);
  const nameH = name.lines * leading(name.size);
  const [cx, cy] = [screen.x + screen.w / 2, screen.y + screen.h * 0.42];
  const scriptSize = Math.min(104, width * 0.26);
  const scriptW = scriptSize * 2.7;

  const land = () => {
    if (landed.current) return;
    landed.current = true;
    haptic.thud();
    onLanded();
  };
  const run = (duration: number) => {
    t.set(withTiming(1, { duration, easing: Easing.linear }, (finished) => {
      if (finished) scheduleOnRN(land);
    }));
  };
  useEffect(() => {
    haptic.tap();
    run(reduced ? 900 : MS);
    const pen = setTimeout(() => haptic.step(), (reduced ? 0 : MS) * WRITES);
    return () => {
      clearTimeout(pen);
      cancelAnimation(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, []);

  const dark = useAnimatedStyle(() => ({ opacity: interpolate(t.get(), [0, 0.14, 0.8, 1], [0, 0.995, 0.995, 0]) }));
  const [small, tiny] = [Math.max(0.3, Math.min(0.9, from.h / nameH)), 0.2];
  const travelling = useAnimatedStyle(() => {
    const at = t.get();
    if (reduced) return { opacity: interpolate(at, [0, 0.2, 0.75, 1], [0, 1, 1, 0]) };
    const come = inOut(Math.min(1, at / 0.19));
    const go = Easing.in(Easing.cubic)(Math.max(0, (at - RISES) / (1 - RISES)));
    const x = (from.x + from.w / 2 - cx) * (1 - come) + (to.x + to.w / 2 - cx) * go;
    const y = (from.y + from.h / 2 - cy) * (1 - come) + (to.y + to.h / 2 - cy) * go;
    return {
      opacity: interpolate(at, [0, 0.05, 0.93, 1], [0.4, 1, 1, 0.2]),
      transform: [{ translateX: x }, { translateY: y }, { scale: (small + (1 - small) * come) * (1 - (1 - tiny) * go) }],
    };
  });
  // The pen goes from left to right along the slope of the hand.
  const written = (at: number) => {
    'worklet';
    return reduced ? 1 : Easing.inOut(Easing.quad)(Math.min(1, Math.max(0, (at - WRITES) / (WRITTEN - WRITES))));
  };
  const writing = useAnimatedStyle(() => {
    const done = written(t.get());
    return { transform: [{ translateX: -scriptW * 1.4 * (1 - done) }] };
  });
  const paper = useAnimatedStyle(() => {
    const done = written(t.get());
    return { transform: [{ translateX: scriptW * 1.4 * (1 - done) }] };
  });
  const script = useAnimatedStyle(() => {
    const go = Math.max(0, (t.get() - RISES) / 0.22);
    return { opacity: Math.max(0, 1 - go), transform: [{ translateY: reduced ? 0 : -70 * go * go }] };
  });

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`The End. ${item.title}`} onPress={() => run(reduced ? 80 : 340)} style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.dark, { left: screen.x, top: screen.y, width: screen.w, height: screen.h }, dark]} />
      <Animated.View style={[styles.name, { left: cx - width / 2, top: cy - nameH / 2, width, height: nameH }, travelling]}>
        <Text maxFontSizeMultiplier={1} numberOfLines={name.cut} style={[styles.nameText, { fontSize: name.size, lineHeight: leading(name.size), letterSpacing: name.size * 0.05 }]}>{name.text}</Text>
      </Animated.View>
      <Animated.View style={[styles.script, { left: cx - scriptW * 0.53, top: cy + nameH / 2 + 8, width: scriptW, height: scriptSize * 1.5 }, script]}>
        <Animated.View style={[styles.window, { width: scriptW * 1.4, left: -scriptW * 0.2 }, writing]}>
          <Animated.View style={[styles.sheet, { width: scriptW * 1.4 }, paper]}>
            <View style={styles.upright}>
              <Text maxFontSizeMultiplier={1} style={[styles.scriptText, { fontSize: scriptSize, lineHeight: scriptSize * 1.5 }]}>The End</Text>
            </View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dark: { position: 'absolute', backgroundColor: '#050403' },
  name: { position: 'absolute', justifyContent: 'center' },
  nameText: { fontFamily: face.name, color: C.lamp, textAlign: 'center', textShadowColor: 'rgba(255,244,214,0.4)', textShadowRadius: 14, textShadowOffset: { width: 0, height: 0 } },
  script: { position: 'absolute' },
  window: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  sheet: { height: '100%', alignItems: 'center' },
  upright: { flex: 1, justifyContent: 'center' },
  scriptText: { fontFamily: face.script, color: C.lamp, paddingHorizontal: 26, textAlign: 'center' },
});
