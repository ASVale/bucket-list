import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, Keyframe, ReduceMotion } from 'react-native-reanimated';

/** Picked up off the desk: a last small step towards you. */
const pickedUp = new Keyframe({
  0: { opacity: 0.4, transform: [{ scale: 0.96 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.out(Easing.cubic) },
})
  .duration(220)
  .reduceMotion(ReduceMotion.System);

/** What an opened list stands on, arriving. See `PickedUp.web.tsx` for why the web has its own. */
export function PickedUp({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Animated.View entering={pickedUp} style={style}>
      {children}
    </Animated.View>
  );
}
