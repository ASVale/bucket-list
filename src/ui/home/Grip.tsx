import type { ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { HOLD_MS, STILL, type GripProps } from './grips';

/**
 * What a list is picked up by. Held for a moment it lifts, and goes where the finger
 * does; let go of without having been anywhere, it asks for its menu instead.
 * In a browser see `Grip.web.tsx`.
 */
export function Grip({ id, carry, onHeld, children }: GripProps & { children: ReactNode }) {
  const { finger, lift, drop, putBack } = carry;
  const been = useSharedValue(false);
  const pan = usePanGesture({
    activateAfterLongPress: HOLD_MS,
    maxPointers: 1,
    onActivate: ({ absoluteX: pageX, absoluteY: pageY }) => {
      'worklet';
      been.set(false);
      finger.set({ pageX, pageY });
      scheduleOnRN(lift, id, { pageX, pageY });
    },
    onUpdate: ({ absoluteX: pageX, absoluteY: pageY, translationX, translationY }) => {
      'worklet';
      if (Math.abs(translationX) + Math.abs(translationY) > STILL) been.set(true);
      finger.set({ pageX, pageY });
    },
    onDeactivate: ({ absoluteX: pageX, absoluteY: pageY, canceled }) => {
      'worklet';
      if (been.get() && !canceled) return scheduleOnRN(drop, { pageX, pageY });
      scheduleOnRN(putBack);
      if (!canceled) scheduleOnRN(onHeld, { pageX, pageY });
    },
  });
  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false}>{children}</View>
    </GestureDetector>
  );
}
