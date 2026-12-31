import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/**
 * Something put down on the page: it comes in from above, a little larger and
 * turned, lands with a small overshoot and stays. Happens once, when it is
 * first shown.
 */
export function Landing({
  delay = 0,
  height = 70,
  turn = 10,
  tilt = 0,
  scale = 1.35,
  style,
  children,
}: {
  delay?: number;
  /** How far above its place it starts. */
  height?: number;
  /** How many degrees it turns on the way. */
  turn?: number;
  /** The angle it comes to rest at. */
  tilt?: number;
  /** How much larger it starts. */
  scale?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const down = useSharedValue(0);
  // Solid almost at once: a thing in mid air is not see-through.
  const seen = useSharedValue(0);
  useEffect(() => {
    seen.set(withDelay(delay, withTiming(1, { duration: reduced ? 200 : 50 })));
    down.set(reduced ? 1 : withDelay(delay, withSpring(1, { damping: 14, stiffness: 170, mass: 0.9 })));
  }, [delay, reduced, down, seen]);
  const moving = useAnimatedStyle(() => {
    const up = 1 - down.get();
    return {
      opacity: seen.get(),
      transform: [
        { translateY: -height * up },
        { rotate: `${tilt + turn * up}deg` },
        { scale: 1 + (scale - 1) * up },
      ],
    };
  });
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}
