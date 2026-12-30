import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

/**
 * The same small step as on phones, as a CSS animation. On the web a custom
 * entering `Keyframe` ends with Reanimated writing the size it measures into the
 * element, on a timer: if the page was busy the step was not over yet, and the
 * list stayed up to 4% too small.
 */
const pickedUp = {
  animationName: {
    from: { opacity: 0.4, transform: [{ scale: 0.96 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  },
  animationDuration: 220,
  animationTimingFunction: cubicBezier(0.215, 0.61, 0.355, 1),
} as const;

export function PickedUp({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  return <Animated.View style={[style, still ? null : pickedUp]}>{children}</Animated.View>;
}
