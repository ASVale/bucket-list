import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';

import { POSTER } from './palette';
import { Rail } from './parts';

/** `out` is the full map: only the bar itself is left, along the foot of the poster. */
export type Snap = 'out' | 'peek' | 'half' | 'full';
export interface SheetHeights {
  out: number;
  peek: number;
  half: number;
  full: number;
}

/** The bar, and the room to get hold of it: some above it, over the map, and a little below. */
const BAR = 15;
const ABOVE = 22;
export const GRIP = 44;

/**
 * The key of the poster, pulled up from the bottom by the poster's own lower
 * bar. Only the bar drags it: everything under the bar scrolls in the ordinary
 * way, and the map above it is never asked to share a touch.
 */
export function Sheet(props: {
  snap: Snap;
  onSnap(snap: Snap): void;
  heights: SheetHeights;
  width: number;
  /** How tall it stands, for anything that rides on its top edge. */
  height: SharedValue<number>;
  reduced: boolean;
  hidden?: boolean;
  /** The list is out of sight, and is not drawn or read. */
  gone?: boolean;
  children: ReactNode;
}) {
  const { snap, onSnap, heights, width, height, reduced, hidden = false, gone = false, children } = props;
  const { out, peek, half, full } = heights;
  const from = useSharedValue(heights[snap]);

  useEffect(() => {
    const to = heights[snap];
    height.set(reduced ? to : withSpring(to, { damping: 26, stiffness: 240, mass: 0.9 }));
  }, [heights, snap, height, reduced]);

  const settle = (to: Snap) => {
    if (to !== snap) haptic.step();
    onSnap(to);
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
      const to: Snap = reach < (out + peek) / 2 ? 'out' : reach < (peek + half) / 2 ? 'peek' : reach < (half + full) / 2 ? 'half' : 'full';
      const rest = to === 'out' ? out : to === 'peek' ? peek : to === 'half' ? half : full;
      height.set(reduced ? withTiming(rest, { duration: 0 }) : withSpring(rest, { damping: 26, stiffness: 240, mass: 0.9, velocity: -event.velocityY }));
      scheduleOnRN(settle, to);
    },
  });

  const style = useAnimatedStyle(() => ({ height: height.get() }));
  const next: Snap = snap === 'half' ? 'full' : 'half';
  return (
    <Animated.View style={[styles.sheet, { width, display: hidden ? 'none' : 'flex' }, style]}>
      {/* The bar, and enough above and below it to get hold of: 44 points in all. */}
      <GestureDetector gesture={drag}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={snap === 'full' ? 'Let the list down' : 'Pull the list up'}
          aria-expanded={snap === 'half' || snap === 'full'}
          onPress={() => settle(next)}
          style={styles.grip}>
          <View style={styles.bar}>
            <Rail width={width} seed={7} />
            <View style={styles.thumb} />
          </View>
        </Pressable>
      </GestureDetector>
      <View style={styles.body}>
        <View aria-hidden={snap === 'out'} style={[styles.fill, { display: gone ? 'none' : 'flex' }]}>{children}</View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { position: 'absolute', zIndex: 3, left: 0, bottom: 0 },
  // Read before the list it pulls, and lies over the top of it.
  grip: { position: 'absolute', zIndex: 1, left: 0, right: 0, top: -ABOVE, height: GRIP, cursor: 'pointer' },
  bar: { marginTop: ABOVE },
  // A dip worn in the bar where a thumb goes.
  thumb: { position: 'absolute', alignSelf: 'center', top: 5.5, width: 42, height: 4, borderRadius: 2, backgroundColor: 'rgba(60,32,8,0.4)', boxShadow: '0px 1px 0px rgba(255,236,200,0.45)' },
  body: { position: 'absolute', left: 0, right: 0, top: BAR, bottom: 0, overflow: 'hidden', backgroundColor: POSTER.key },
});
