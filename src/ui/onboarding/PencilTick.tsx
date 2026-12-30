import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../tokens';

const Stroke = Animated.createAnimatedComponent(Path);
const LENGTH = 34;

/** A tick drawn in one go over its box, breaking out of the corner. */
export function PencilTick({ size, color = colors.tickGreen }: { size: number; color?: string }) {
  const reduced = useReducedMotion();
  const drawn = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    drawn.set(withTiming(1, { duration: 260 }));
  }, [drawn]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: LENGTH * (1 - drawn.get()) }));
  return (
    <View pointerEvents="none" style={styles.tick} aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Stroke
          d="M4 11.5Q7 14.5 8.6 18.5Q12.5 8.5 22 2.5"
          fill="none"
          stroke={color}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${LENGTH} ${LENGTH}`}
          animatedProps={props}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  tick: { position: 'absolute', left: 1, bottom: 1 },
});
