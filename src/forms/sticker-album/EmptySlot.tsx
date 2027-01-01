import { memo, use, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { G, Path, Rect } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { FootballContext, MEDAL, medalWords } from './crest';
import { C, numberOf, shortName } from './palette';
import { SHIELD_PATH } from './Sticker';

export interface EmptySlotProps {
  item: ItemView;
  position: number;
  width: number;
  height: number;
  /** Top of the queue: printed in blue with a WANTED tab. */
  wanted: boolean;
  /** Draws the eye here, once each time it changes to a new number above 0. */
  spotlight: number;
}

/** The printed space a sticker goes in. */
export const EmptySlot = memo(function EmptySlot({
  item,
  position,
  width: w,
  height: h,
  wanted,
  spotlight,
}: EmptySlotProps) {
  const reduced = useReducedMotion();
  const football = use(FootballContext);
  const { letters, name } = football ? { letters: numberOf(item, position), name: shortName(item) } : medalWords(item, position);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!spotlight) return;
    const beat = withSequence(withTiming(1, { duration: 200 }), withTiming(0, { duration: 260 }));
    pulse.set(withDelay(120, withSequence(beat, beat, beat)));
  }, [spotlight, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduced ? 1 : 1 + pulse.get() * 0.09 }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  const line = wanted ? C.blue : C.slotLine;
  // Bigger writing comes with a bigger space, so it is worked in here and not scaled again.
  const grown = useGrown();
  // A long word is set smaller, and not broken in two.
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length));
  const nameSize = Math.min(w * 0.148, (w > 105 * grown ? 18 : 13.5) * grown, (w - 8) / (longest * 0.5));
  const shield = Math.min(h * 0.74, w * 0.78) / 46;

  return (
    <Animated.View style={[{ width: w, height: h }, pulseStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.glow, glowStyle]} />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Rect
          x={1}
          y={1}
          width={w - 2}
          height={h - 2}
          rx={4}
          fill="#fff"
          fillOpacity={wanted ? 0.55 : 0.2}
          stroke={line}
          strokeWidth={wanted ? 1.8 : 1.4}
          strokeDasharray="4.5 3.2"
        />
        <G transform={`translate(${w / 2 - 20 * shield} ${h * 0.49 - 23 * shield}) scale(${shield})`}>
          <Path d={football ? SHIELD_PATH : MEDAL} fill="#D9D2BC" fillOpacity={0.34} />
        </G>
      </Svg>
      <View style={styles.text}>
        <Text allowFontScaling={false} style={[styles.number, { fontSize: Math.min(w * 0.22, (w > 105 * grown ? 25 : 19) * grown) }, wanted && { color: C.blue }]}>
          {letters}
        </Text>
        <Text allowFontScaling={false}
          numberOfLines={2}
          style={[styles.name, { fontSize: nameSize, lineHeight: nameSize * 1.06 }, wanted && { color: C.blueDeep }]}>
          {name}
        </Text>
      </View>
      {wanted ? (
        <View style={styles.tab}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.tabText}>Wanted</Text>
        </View>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  glow: { borderRadius: 5, backgroundColor: C.yellow },
  text: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 3,
  },
  number: { fontFamily: font.mono.medium, color: C.slotNumber },
  name: {
    fontFamily: font.barlow.bold,
    color: C.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.25,
    textAlign: 'center',
  },
  tab: {
    position: 'absolute',
    top: -6,
    alignSelf: 'center',
    backgroundColor: C.blue,
    paddingHorizontal: 5,
    paddingVertical: 0.5,
    borderRadius: 2,
    transform: [{ rotate: '-3deg' }],
  },
  tabText: {
    fontFamily: font.barlow.bold,
    fontSize: 9.5,
    lineHeight: 12,
    letterSpacing: 0.7,
    color: C.white,
    textTransform: 'uppercase',
  },
});
