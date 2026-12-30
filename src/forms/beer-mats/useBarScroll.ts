import { useCallback, useMemo } from 'react';
import type { FlatList } from 'react-native';
import { cancelAnimation, Easing, scrollTo, useAnimatedReaction, useSharedValue, withTiming, type AnimatedRef, type SharedValue } from 'react-native-reanimated';

const SLIDE_MS = 480;

/** Runs the bar to a place on it, and gives way as soon as a finger does. */
export function useBarScroll(list: AnimatedRef<FlatList<any>>, scrollY: SharedValue<number>, room: number, reduced: boolean) {
  const y = useSharedValue(0);
  const on = useSharedValue(false);
  useAnimatedReaction(
    () => y.get(),
    (now, before) => {
      if (on.get() && now !== before) scrollTo(list, 0, now, false);
    },
  );
  /** Returns how long to wait before it has arrived. */
  const slideTo = useCallback(
    (to: number): number => {
      const now = scrollY.get();
      if (Math.abs(to - now) < 2) return 0;
      const arrive = (finished?: boolean) => {
        'worklet';
        if (!finished) return;
        scrollTo(list, 0, to, false);
        on.set(false);
      };
      on.set(false);
      // Somewhere far off starts from close by: its mats could not keep up.
      const far = Math.abs(to - now) > room * 1.6;
      y.set(far ? to + Math.sign(now - to) * room : now);
      on.set(true);
      y.set(withTiming(to, { duration: reduced ? 1 : SLIDE_MS, easing: Easing.bezier(0.3, 0, 0.15, 1) }, arrive));
      return reduced ? 60 : SLIDE_MS + 40;
    },
    [list, on, reduced, room, scrollY, y],
  );
  const release = useCallback(() => {
    'worklet';
    on.set(false);
    cancelAnimation(y);
  }, [on, y]);
  return useMemo(() => ({ slideTo, release }), [slideTo, release]);
}
