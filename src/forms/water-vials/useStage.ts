import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Easing,
  useAnimatedReaction,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import type { Carried, Stage } from './stage';

type FrameInfo = Parameters<Parameters<typeof useFrameCallback>[0]>[0];

/** Holding an empty vial fills it in this long. */
export const POUR_MS = 1050;
/** The water settles this long after the last touch, and the clock stops. */
const REST_AFTER_S = 40;

/** The shared values every vial is drawn from, and the clock that moves them. */
export function useStage(reduced: boolean): {
  stage: Stage;
  tilt: ReturnType<typeof useSharedValue<number>>;
  stir: () => void;
} {
  const clock = useSharedValue(0);
  const slosh = useSharedValue(0);
  const chop = useSharedValue(0);
  const calm = useSharedValue(reduced ? 0 : 1);
  const scrollY = useSharedValue(0);
  const viewHeight = useSharedValue(1000);
  const pouringId = useSharedValue<string | null>(null);
  const pour = useSharedValue(0);
  const bubbles = useSharedValue(0);
  const cork = useSharedValue(0);
  const corkY = useSharedValue(0);
  const carried = useSharedValue<Carried | null>(null);
  const progress = useSharedValue(0);
  const pickedId = useSharedValue<string | null>(null);
  const lift = useSharedValue(0);

  const tilt = useSharedValue(0);
  const speed = useSharedValue(0);
  const lastY = useSharedValue(0);
  const seconds = useSharedValue(0);
  const stirredAt = useSharedValue(0);
  const asleep = useSharedValue(reduced);

  const frameRef = useRef<{ setActive(on: boolean): void } | null>(null);
  const setRunning = useCallback((on: boolean) => frameRef.current?.setActive(on), []);

  // Memoised: a new callback on every render would restart the frame loop.
  const advance = useCallback((info: FrameInfo) => {
    'worklet';
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16) / 1000);
    seconds.set(seconds.value + dt);

    // Water in a carried tray: a damped swing, pushed by scrolling and tilt.
    const travelled = scrollY.value - lastY.value;
    lastY.set(scrollY.value);
    const push = Math.max(-60, Math.min(60, travelled));
    speed.set(speed.value + (-90 * (slosh.value - tilt.value) - 2.6 * speed.value) * dt + push * 0.012);
    const swing = Math.max(-0.38, Math.min(0.38, slosh.value + speed.value * dt));
    const ripple = Math.min(1.3, chop.value * Math.exp(-1.5 * dt) + Math.abs(push) * 0.006);

    const resting = seconds.value - stirredAt.value > REST_AFTER_S;
    calm.set(Math.max(0, Math.min(1, calm.value + (resting ? -dt / 3 : dt / 1.5))));

    const lively = Math.abs(speed.value) > 0.05 || ripple > 0.08 || pouringId.value !== null;
    if (lively) {
      slosh.set(swing);
      chop.set(ripple);
      clock.set(seconds.value);
    } else {
      // At rest a slow sway needs only thirty frames a second.
      const tick = Math.floor(seconds.value * 30) / 30;
      if (tick !== clock.value) {
        slosh.set(swing);
        chop.set(ripple < 0.02 ? 0 : ripple);
        clock.set(tick);
      }
    }
    if (resting && calm.value === 0 && !lively && !asleep.value) {
      asleep.set(true);
      scheduleOnRN(setRunning, false);
    }
  }, [calm, chop, clock, lastY, pouringId, scrollY, seconds, setRunning, slosh, speed, stirredAt, asleep, tilt]);
  const frame = useFrameCallback(advance, !reduced);
  useEffect(() => {
    frameRef.current = frame;
  }, [frame]);

  const stir = useCallback(() => {
    'worklet';
    stirredAt.set(seconds.value);
    if (asleep.value && !reduced) {
      asleep.set(false);
      scheduleOnRN(setRunning, true);
    }
  }, [stirredAt, seconds, asleep, reduced, setRunning]);

  const stage = useMemo<Stage>(
    () => ({
      clock, slosh, chop, calm, scrollY, viewHeight, pouringId, pour, bubbles, cork, corkY,
      carried, progress, pickedId, lift,
    }),
    [clock, slosh, chop, calm, scrollY, viewHeight, pouringId, pour, bubbles, cork, corkY,
      carried, progress, pickedId, lift],
  );
  return { stage, tilt, stir };
}

/**
 * The signature gesture: water rises while a vial is held, drains if it is let
 * go early, and is corked when it reaches its level. `onCorked` runs once the
 * cork has stopped bouncing.
 */
export function usePour(
  stage: Stage,
  reduced: boolean,
  stir: () => void,
  onCorked: (id: string) => void,
) {
  const { pouringId, pour, bubbles, cork, corkY } = stage;
  /** From the moment the vial is full until it is back in the rack. */
  const committed = useSharedValue(false);
  const holding = useSharedValue(false);

  const step = useCallback(() => haptic.step(), []);
  const thud = useCallback(() => haptic.thud(), []);

  // A faint click for every ninth of the vial, only while it is rising.
  useAnimatedReaction(
    () => Math.floor(pour.value * 9),
    (mark, before) => {
      if (before !== null && mark > before && holding.value) scheduleOnRN(step);
    },
  );

  const begin = useCallback(
    (id: string, quick: boolean) => {
      'worklet';
      if (committed.value) return;
      stir();
      if (pouringId.value !== id) {
        pouringId.set(id);
        pour.set(0);
      }
      cork.set(0);
      holding.set(true);
      const full = quick && reduced ? 260 : POUR_MS;
      bubbles.set(reduced ? 0 : withTiming(1, { duration: 160 }));
      pour.set(withTiming(
        1,
        { duration: Math.max(60, full * (1 - pour.value)), easing: Easing.bezier(0.3, 0.1, 0.6, 1) },
        (finished) => {
          if (!finished) return;
          committed.set(true);
          holding.set(false);
          bubbles.set(withTiming(0, { duration: 650 }));
          const settled = (done?: boolean) => {
            'worklet';
            if (done) scheduleOnRN(onCorked, id);
          };
          if (reduced) {
            corkY.set(0);
            cork.set(withTiming(1, { duration: 200 }, (done) => {
              if (done) scheduleOnRN(thud);
              settled(done);
            }));
            return;
          }
          const down = { easing: Easing.in(Easing.quad) };
          const up = { easing: Easing.out(Easing.quad) };
          corkY.set(16);
          cork.set(withDelay(90, withTiming(1, { duration: 110 })));
          corkY.set(withDelay(
            150,
            withSequence(
              withTiming(0, { duration: 190, ...down }, (done) => {
                if (done) scheduleOnRN(thud);
              }),
              withTiming(5, { duration: 85, ...up }),
              withTiming(0, { duration: 85, ...down }),
              withTiming(1.4, { duration: 50, ...up }),
              withTiming(0, { duration: 50, ...down }),
              withTiming(0, { duration: 130 }, settled),
            ),
          ));
        },
      ));
    },
    [stir, reduced, committed, holding, pouringId, pour, bubbles, cork, corkY, onCorked, thud],
  );

  const release = useCallback(
    (id: string) => {
      'worklet';
      if (committed.value || !holding.value || pouringId.value !== id) return;
      holding.set(false);
      bubbles.set(withTiming(0, { duration: 200 }));
      pour.set(withTiming(
        0,
        { duration: 140 + 520 * pour.value, easing: Easing.in(Easing.quad) },
        (finished) => {
          if (finished) pouringId.set(null);
        },
      ));
    },
    [committed, holding, pouringId, pour, bubbles],
  );

  /** The vial is back in the rack; the next one can be poured. */
  const finish = useCallback(() => {
    'worklet';
    pouringId.set(null);
    bubbles.set(0);
    pour.set(0);
    cork.set(0);
    committed.set(false);
  }, [committed, pouringId, pour, bubbles, cork]);

  return { begin, release, finish };
}
