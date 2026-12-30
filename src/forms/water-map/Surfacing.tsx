import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

/** How long it takes to come up somewhere else. */
export const SURFACE_MS = 1100;

/** A bubble's place in the rush: where across, how big, how late, how far it wanders. */
const BUBBLES = [
  [0.08, 9, 0.0, 14], [0.17, 5, 0.22, -9], [0.24, 13, 0.08, 6], [0.33, 6, 0.3, -12], [0.41, 8, 0.02, 10], [0.47, 4, 0.36, 4],
  [0.55, 11, 0.14, -7], [0.62, 6, 0.26, 12], [0.7, 15, 0.05, -5], [0.78, 5, 0.33, 8], [0.85, 9, 0.18, -11], [0.93, 7, 0.1, 5],
  [0.13, 4, 0.4, 7], [0.5, 6, 0.44, -6], [0.88, 4, 0.42, 9], [0.29, 10, 0.2, -4],
] as const;

function Bubble({ rush, across, size, late, wander, width, rise }: { rush: SharedValue<number>; across: number; size: number; late: number; wander: number; width: number; rise: number }) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (rush.get() - late) / (1 - 0.44)));
    return {
      opacity: t <= 0 || t >= 1 ? 0 : Math.min(1, t * 6) * (1 - t * t),
      transform: [{ translateX: across * width + Math.sin(t * 7 + across * 20) * wander }, { translateY: -t * rise }, { scale: 0.7 + t * 0.5 }],
    };
  });
  return (
    <Animated.View style={[styles.bubble, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <View style={[styles.glint, { width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15, left: size * 0.18, top: size * 0.16 }]} />
    </Animated.View>
  );
}

/**
 * Coming up elsewhere: a rush of bubbles goes up from the waterline across
 * the chart while it travels to the water chosen. Each `count` is one rush.
 */
export function Surfacing({ count, from, width, rise, reduced }: { count: number; from: number; width: number; rise: number; reduced: boolean }) {
  const rush = useSharedValue(1);
  useEffect(() => {
    if (count === 0 || reduced) return;
    rush.set(0);
    rush.set(withTiming(1, { duration: SURFACE_MS + 250, easing: Easing.out(Easing.quad) }));
  }, [count, reduced, rush]);
  if (count === 0 || reduced) return null;
  return (
    <View pointerEvents="none" style={[styles.field, { top: from }]}>
      {BUBBLES.map(([across, size, late, wander], at) => (
        <Bubble key={at} rush={rush} across={across} size={Math.round(size * 1.7)} late={late} wander={wander} width={width} rise={rise * (0.55 + ((at * 7) % 10) / 22)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { position: 'absolute', left: 0, width: 0, height: 0 },
  bubble: { position: 'absolute', left: 0, top: 0, borderWidth: 1.4, borderColor: 'rgba(18,86,94,0.82)', backgroundColor: 'rgba(46,128,136,0.30)', boxShadow: '0px 1px 2px rgba(30,40,54,0.25)' },
  glint: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.9)' },
});
