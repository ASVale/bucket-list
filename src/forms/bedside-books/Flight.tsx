import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';

import { Spine, Upright } from './Spine';

export interface Journey {
  item: ItemView;
  /** Lying: its middle, its length, how thick, how crooked. */
  from: { x: number; y: number; length: number; thick: number; tilt: number };
  /** Standing: its top left. */
  to: { x: number; y: number; height: number };
}

export const FLIGHT_MS = 1080;

const ease = (at: number) => {
  'worklet';
  const t = Math.min(1, Math.max(0, at));
  return t * t * (3 - 2 * t);
};

/** Up off the pile, over on to its feet, and down into its place on the shelf. */
export function Flight({ item, from, to, onHome }: Journey & { onHome(): void }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: FLIGHT_MS, easing: Easing.linear }));
    const timer = setTimeout(onHome, FLIGHT_MS);
    return () => clearTimeout(timer);
  }, [t, onHome]);
  const { thick, length, tilt } = from;
  const { height } = to;
  const [endX, endY] = [to.x + thick / 2, to.y + height / 2];
  const whole = useAnimatedStyle(() => {
    const at = t.value;
    const [up, go, down] = [ease(at / 0.24), ease((at - 0.18) / 0.6), ease((at - 0.8) / 0.2)];
    const hover = endY - 34;
    return {
      transform: [
        { translateX: from.x + (endX - from.x) * go - thick / 2 },
        { translateY: from.y - 40 * up * (1 - go) + (hover - from.y) * go - Math.sin(go * Math.PI) * 46 + 34 * down - height / 2 },
        { rotate: `${(tilt - 90) * (1 - ease((at - 0.2) / 0.48))}deg` },
        { scale: 1 + 0.12 * up * (1 - down) },
        { scaleY: length / height + (1 - length / height) * ease((at - 0.24) / 0.46) },
      ],
    };
  });
  const lying = useAnimatedStyle(() => ({ opacity: 1 - ease((t.value - 0.28) / 0.16) }));
  const stood = useAnimatedStyle(() => ({ opacity: ease((t.value - 0.24) / 0.14) }));
  return (
    <Animated.View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, top: 0, width: thick, height, boxShadow: '0px 14px 22px rgba(0,0,0,0.45)' }, whole]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, stood]}><Upright item={item} width={thick} height={height} worn /></Animated.View>
      <Animated.View style={[{ position: 'absolute', left: (thick - length) / 2, top: (height - thick) / 2, width: length, height: thick }, lying]}>
        <View style={{ transform: [{ rotate: '90deg' }, { scaleX: height / length }] }}><Spine item={item} length={length} thick={thick} /></View>
      </Animated.View>
    </Animated.View>
  );
}
