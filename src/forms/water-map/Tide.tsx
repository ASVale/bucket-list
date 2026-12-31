import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';

import { SURFACE, type TideHeights } from './metrics';
import { WET } from './palette';
import { CREST, Waves } from './parts';

/** `out` is the full map: only a strip of water is left, with the ring on it. */
export type Level = 'out' | 'peek' | 'half' | 'full';

/** How much of the strip you pull it by stands above the waterline, over the chart. */
const ABOVE = 16;
const SPRING = { damping: 26, stiffness: 230, mass: 0.9 };

/** Light coming down through the water, at a slant: the same in the drawer, the panel and a card. */
export function Shafts({ strength = 1 }: { strength?: number }) {
  const lit = (alpha: number) => `rgba(255,222,165,${(alpha * strength).toFixed(3)})`;
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['transparent', lit(0.15), 'transparent', 'transparent', lit(0.11), 'transparent', 'transparent', lit(0.08), 'transparent']}
      locations={[0.06, 0.12, 0.22, 0.34, 0.4, 0.5, 0.62, 0.68, 0.78]}
      start={{ x: 0, y: 0.1 }}
      end={{ x: 1, y: 0.36 }}
      style={StyleSheet.absoluteFill}
    />
  );
}

/** The water itself, from the surface down: lighter where the day gets in. */
export function Depths({ top = WET.surface, bottom = WET.deeper, middle = WET.deep }: { top?: string; middle?: string; bottom?: string }) {
  return <LinearGradient pointerEvents="none" colors={[top, middle, bottom]} locations={[0, 0.34, 1]} style={StyleSheet.absoluteFill} />;
}

/**
 * The lower part of the room: you are half under, and the list is in the
 * water. Its top edge is the waterline, which is what you take hold of to
 * raise the water over the chart or let it down. Only that strip drags;
 * everything below it scrolls in the ordinary way.
 */
export function Tide(props: {
  level: Level;
  onLevel(level: Level): void;
  heights: TideHeights;
  width: number;
  /** How high the water stands, for anything that rides on it. */
  height: SharedValue<number>;
  reduced: boolean;
  hidden?: boolean;
  /** The list is out of sight, and is not drawn or read. */
  gone?: boolean;
  /** Floats on the surface at the left: the ring. */
  afloat?: ReactNode;
  children: ReactNode;
}) {
  const { level, onLevel, heights, width, height, reduced, hidden = false, gone = false, afloat, children } = props;
  const { out, peek, half, full } = heights;
  const from = useSharedValue(heights[level]);

  useEffect(() => {
    const to = heights[level];
    height.set(reduced ? to : withSpring(to, SPRING));
  }, [heights, level, height, reduced]);

  // The surface never quite stands still.
  const drift = useSharedValue(0);
  useEffect(() => {
    if (reduced || hidden) return;
    drift.set(0);
    drift.set(withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(drift);
  }, [drift, reduced, hidden]);
  const drifting = useAnimatedStyle(() => ({ transform: [{ translateX: -CREST * 2 + drift.get() * CREST * 2 }] }));

  const settle = (to: Level) => {
    if (to !== level) haptic.step();
    onLevel(to);
  };
  const drag = usePanGesture({
    minDistance: 3,
    onBegin: () => {
      'worklet';
      from.set(height.get());
    },
    onUpdate: (event) => {
      'worklet';
      height.set(Math.max(out - 6, Math.min(full + 14, from.get() - event.translationY)));
    },
    onDeactivate: (event) => {
      'worklet';
      // Where it would come to rest if let go at this speed.
      const reach = height.get() - event.velocityY * 0.16;
      const to: Level = reach < (out + peek) / 2 ? 'out' : reach < (peek + half) / 2 ? 'peek' : reach < (half + full) / 2 ? 'half' : 'full';
      const rest = to === 'out' ? out : to === 'peek' ? peek : to === 'half' ? half : full;
      height.set(reduced ? withTiming(rest, { duration: 0 }) : withSpring(rest, { ...SPRING, velocity: -event.velocityY }));
      scheduleOnRN(settle, to);
    },
  });

  const style = useAnimatedStyle(() => ({ height: height.get() }));
  const next: Level = level === 'half' ? 'full' : 'half';
  return (
    <Animated.View style={[styles.tide, { width, display: hidden ? 'none' : 'flex' }, style]}>
      <View style={styles.body}>
        <Depths />
        <Shafts />
        <View aria-hidden={level === 'out'} style={[styles.fill, { display: gone ? 'none' : 'flex' }]}>{children}</View>
      </View>
      <View pointerEvents="none" style={styles.surface}>
        <Animated.View style={drifting}>
          <Waves width={width + CREST * 2} colour={WET.surface} height={12} />
        </Animated.View>
      </View>
      <GestureDetector gesture={drag}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={level === 'full' ? 'Let the list down' : 'Pull the list up'}
          aria-expanded={level === 'half' || level === 'full'}
          onPress={() => settle(next)}
          style={styles.grip}>
          {/* Short strokes of light on the swell, clear of the ring: where a hand goes. */}
          <View style={styles.hold}>
            <View style={[styles.stroke, { width: 30 }]} />
            <View style={[styles.stroke, { width: 20 }]} />
          </View>
        </Pressable>
      </GestureDetector>
      {afloat ? (
        <View pointerEvents="box-none" style={styles.afloat}>
          {afloat}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tide: { position: 'absolute', left: 0, bottom: 0 },
  body: { position: 'absolute', left: 0, right: 0, top: 9, bottom: 0, overflow: 'hidden', backgroundColor: WET.deep },
  surface: { position: 'absolute', left: 0, right: 0, top: 0, height: 12, overflow: 'hidden' },
  grip: { position: 'absolute', left: 0, right: 0, top: -ABOVE, height: ABOVE + SURFACE - 4, cursor: 'pointer' },
  hold: { position: 'absolute', right: 20, top: ABOVE + 15, alignItems: 'flex-end', gap: 3 },
  stroke: { height: 2, borderRadius: 1, backgroundColor: 'rgba(251,235,208,0.5)' },
  afloat: { position: 'absolute', left: 0, right: 0, top: -24, height: 60 },
});
