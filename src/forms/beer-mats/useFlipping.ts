import { useCallback, useEffect, useRef, useState } from 'react';
import { Easing, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemId } from '@/core';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { HOLD_STARTS_MS, LIFT_MS, TAP_ENDS_MS } from './motion';

/** The one mat that is being turned over. */
export interface Hand {
  id: ItemId;
  key: number;
  /** False while its edge is being lifted; true once it has left the bar. */
  flying: boolean;
  /** Settled and reported; waiting for the bar to show it face up. */
  ticked: boolean;
}

interface Options {
  lift: SharedValue<number>;
  reduced: boolean;
  tick(id: ItemId): void;
  open(id: ItemId): void;
  isGot(id: ItemId): boolean;
}

/**
 * Tells a tap (open it) from a hold (flip it) and from a finger that only wants
 * to scroll, and looks after the mat in the hand until it is reported.
 */
export function useFlipping({ lift, reduced, tick, open, isGot }: Options) {
  const [hand, setHand] = useState<Hand | null>(null);
  /** The same thing, for callbacks that must not wait for a render. */
  const now = useRef<Hand | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** This touch has become a scroll: no longer a tap. */
  const spent = useRef(false);
  const downAt = useRef(0);
  /** A finger is dragging. Presses that are reported late are not holds. */
  const dragging = useRef(false);
  const slidAt = useRef(0);
  const count = useRef(0);

  const put = useCallback((next: Hand | null) => {
    now.current = next;
    setHand(next);
  }, []);
  const stopTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stopTimer, [stopTimer]);

  const throwIt = useCallback(
    (key: number) => {
      const held = now.current;
      if (!held || held.key !== key || held.flying) return;
      lift.set(withTiming(1, { duration: 80 }));
      put({ ...held, flying: true });
    },
    [lift, put],
  );

  const grab = useCallback(
    (slot: BoardSlot) => {
      if (slot.got || isGot(slot.id)) return null;
      if (now.current) return now.current.id === slot.id && !now.current.flying ? now.current : null;
      count.current += 1;
      const held = { id: slot.id, key: count.current, flying: false, ticked: false };
      lift.set(0);
      put(held);
      haptic.tap();
      return held;
    },
    [isGot, lift, put],
  );

  const raise = useCallback(
    (key: number, duration: number) => {
      lift.set(withDelay(
        30,
        withTiming(1, { duration, easing: Easing.bezier(0.3, 0, 0.6, 1) }, (finished) => {
          if (finished) scheduleOnRN(throwIt, key);
        }),
      ));
    },
    [lift, throwIt],
  );

  const gone = useCallback(
    (key: number) => {
      if (now.current?.key === key && !now.current.flying) put(null);
    },
    [put],
  );
  /** Let go too soon: it drops back flat. */
  const letGo = useCallback(() => {
    stopTimer();
    const held = now.current;
    if (!held || held.flying) return;
    lift.set(withTiming(0, { duration: reduced ? 80 : 150, easing: Easing.in(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(gone, held.key);
    }));
  }, [gone, lift, reduced, stopTimer]);

  const onPressIn = useCallback(
    (slot: BoardSlot) => {
      // A finger put down to stop the bar means nothing by the mat under it.
      spent.current = dragging.current || Date.now() - slidAt.current < 260;
      if (spent.current) return;
      downAt.current = Date.now();
      stopTimer();
      if (slot.got) return;
      timer.current = setTimeout(() => {
        const held = grab(slot);
        if (!held) return;
        raise(held.key, LIFT_MS);
      }, HOLD_STARTS_MS);
    },
    [grab, raise, stopTimer],
  );

  const onPress = useCallback(
    (slot: BoardSlot) => {
      stopTimer();
      // A slow tap may have begun to lift the mat; it is still a tap.
      if (!spent.current && Date.now() - downAt.current < TAP_ENDS_MS) open(slot.id);
    },
    [open, stopTimer],
  );

  /** The finger turned out to be scrolling the bar. */
  const onSlide = useCallback(() => {
    dragging.current = true;
    spent.current = true;
    letGo();
  }, [letGo]);
  const onSlideEnd = useCallback(() => {
    dragging.current = false;
    slidAt.current = Date.now();
  }, []);

  /** No finger at all: the button and the accessibility action. */
  const flipAlone = useCallback(
    (slot: BoardSlot) => {
      const held = grab(slot);
      if (held) raise(held.key, LIFT_MS * 0.8);
    },
    [grab, raise],
  );

  const onSettled = useCallback(
    (slot: BoardSlot) => {
      tick(slot.id);
      if (now.current) put({ ...now.current, ticked: true });
    },
    [put, tick],
  );

  // Hand over once the bar itself shows the mat face up. If it never does
  // (the tick was refused), the mat is not left hanging.
  const waiting = hand?.ticked ? hand.id : null;
  const got = waiting !== null && isGot(waiting);
  useEffect(() => {
    if (waiting === null) return;
    const handOver = setTimeout(() => {
      lift.set(0);
      put(null);
    }, got ? 120 : 1200);
    return () => clearTimeout(handOver);
  }, [waiting, got, lift, put]);

  return { hand, onPressIn, onPressOut: letGo, onPress, onSlide, onSlideEnd, flipAlone, onSettled };
}
