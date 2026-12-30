import { useCallback, useMemo } from 'react';
import type { FlatList } from 'react-native';
import {
  cancelAnimation,
  Easing,
  scrollTo,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';

const SLIDE_MS = 420;

/** Slides the board on the UI thread, and gives way as soon as a finger does. */
export function useBoardScroll(
  list: AnimatedRef<FlatList<any>>,
  scrollY: SharedValue<number>,
  reduced: boolean,
) {
  const y = useSharedValue(0);
  const on = useSharedValue(false);
  useAnimatedReaction(
    () => y.get(),
    (now, before) => {
      if (on.get() && now !== before) scrollTo(list, 0, now, false);
    },
  );

  /**
   * Bring a stretch of board into `room` points of clear view, moving no more
   * than needed. Returns how long to wait before it has arrived.
   */
  const show = useCallback(
    (top: number, height: number, room: number, end: number): number => {
      const now = scrollY.get();
      const lowest = Math.max(0, top - 6);
      const highest = Math.min(lowest, top + height + 8 - room);
      const to = Math.max(0, Math.min(Math.max(0, end), Math.min(lowest, Math.max(highest, now))));
      if (Math.abs(to - now) < 2) return 0;
      const arrive = (finished?: boolean) => {
        'worklet';
        if (!finished) return;
        // The last step can be a long one if a frame was slow, and the
        // reaction above would run after this had switched it off.
        scrollTo(list, 0, to, false);
        on.set(false);
      };
      on.set(false);
      // A job far away starts from close by, or its rows cannot keep up.
      const far = Math.abs(to - now) > room * 1.6;
      y.set(far ? to + Math.sign(now - to) * room : now);
      on.set(true);
      if (reduced) {
        y.set(withTiming(to, { duration: 1 }, arrive));
        return 60;
      }
      y.set(withTiming(to, { duration: SLIDE_MS, easing: Easing.inOut(Easing.cubic) }, arrive));
      return SLIDE_MS + 40;
    },
    [list, on, reduced, scrollY, y],
  );
  const release = useCallback(() => {
    'worklet';
    on.set(false);
    cancelAnimation(y);
  }, [on, y]);
  return useMemo(() => ({ show, release }), [show, release]);
}
