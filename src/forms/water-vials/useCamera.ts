import { useCallback, useMemo } from 'react';
import type { FlatList } from 'react-native';
import {
  Easing,
  cancelAnimation,
  scrollTo,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';

export interface Camera {
  /** Worklet. Bring a shelf into the clear space, moving no more than needed. */
  show(shelf: number, duration: number): void;
  /** Worklet. One frame of trailing after a shelf position (may be fractional). */
  follow(shelf: number): void;
  /** Worklet. The user has taken hold of the list: let go of it. */
  release(): void;
}

/** Scrolls the rack on the UI thread, without fighting the user's own scrolling. */
export function useCamera(
  list: AnimatedRef<FlatList<any>>,
  scrollY: SharedValue<number>,
  viewHeight: SharedValue<number>,
  /** Height at the bottom covered by the dock or the tag. */
  covered: SharedValue<number>,
  shelfCount: number,
  rowHeight: number,
): Camera {
  const y = useSharedValue(0);
  const on = useSharedValue(false);

  useAnimatedReaction(
    () => y.value,
    (now, before) => {
      if (on.value && now !== before) scrollTo(list, 0, now, false);
    },
  );

  const target = useCallback(
    (shelf: number) => {
      'worklet';
      const clear = viewHeight.value - covered.value;
      const top = shelf * rowHeight;
      const lowest = top - 8;
      const highest = Math.min(lowest, top + rowHeight + 6 - clear);
      const wanted = Math.min(lowest, Math.max(highest, scrollY.value));
      const end = shelfCount * rowHeight + covered.value - viewHeight.value;
      return Math.max(0, Math.min(end, wanted));
    },
    [viewHeight, covered, scrollY, rowHeight, shelfCount],
  );

  const show = useCallback(
    (shelf: number, duration: number) => {
      'worklet';
      const to = target(shelf);
      if (Math.abs(to - scrollY.value) < 1) return;
      on.set(false);
      y.set(scrollY.value);
      on.set(true);
      y.set(withTiming(to, { duration, easing: Easing.inOut(Easing.cubic) }, (done) => {
        on.set(false);
        // The reaction would miss this last step, which is a long one if frames dropped.
        if (done) scrollTo(list, 0, to, false);
      }));
    },
    [target, scrollY, on, y, list],
  );
  const follow = useCallback(
    (shelf: number) => {
      'worklet';
      const gap = target(shelf) - scrollY.value;
      if (Math.abs(gap) < 0.5) return;
      scrollTo(list, 0, scrollY.value + gap * 0.24, false);
    },
    [target, scrollY, list],
  );
  const release = useCallback(() => {
    'worklet';
    on.set(false);
    cancelAnimation(y);
  }, [on, y]);

  return useMemo(() => ({ show, follow, release }), [show, follow, release]);
}
