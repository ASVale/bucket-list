import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { ItemId } from '@/core';

import type { BoardSlot } from '../engines/board';

/** Where the finger is: on the board (it slides) or on the glass (it does not). */
export interface Finger {
  x: number;
  y: number;
  board: boolean;
}

export interface Hand {
  slot: BoardSlot;
  /** Nobody is holding it: it flies up and hangs itself (a tap). */
  auto: boolean;
  /** Came out of the toolbox under the finger, not off the outline. */
  fromBox: boolean;
  landed: boolean;
  ticked: boolean;
  key: number;
}

export interface Hanging {
  hand: Hand | null;
  finger: SharedValue<Finger>;
  held: SharedValue<boolean>;
  /** A tap: the tool goes up by itself. */
  hangUp(slot: BoardSlot): void;
  /** Pressed and held on its outline: the tool comes to the finger. */
  takeHeld(slot: BoardSlot): void;
  /** Dragged out of the toolbox. */
  takeFromBox(slot: BoardSlot): void;
}

/** Keeps track of the one tool that may be in the hand, and ticks its job. */
export function useHanging({
  tick,
  isGot,
  bringIntoView,
}: {
  tick(id: ItemId): void;
  isGot(id: ItemId): boolean;
  /** Slide the board to a job. Returns how long that takes. */
  bringIntoView(id: ItemId): number;
}) {
  const [hand, setHand] = useState<Hand | null>(null);
  const finger = useSharedValue<Finger>({ x: 0, y: 0, board: true });
  const held = useSharedValue(false);
  const busy = useRef(false);
  const count = useRef(0);
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (wait.current) clearTimeout(wait.current);
    },
    [],
  );

  const take = useCallback((slot: BoardSlot, auto: boolean, fromBox: boolean) => {
    count.current += 1;
    setHand({ slot, auto, fromBox, landed: false, ticked: false, key: count.current });
  }, []);

  const hangUp = useCallback(
    (slot: BoardSlot) => {
      if (busy.current || slot.got) return;
      busy.current = true;
      const slide = bringIntoView(slot.id);
      if (slide === 0) take(slot, true, false);
      else wait.current = setTimeout(() => take(slot, true, false), slide);
    },
    [bringIntoView, take],
  );
  const takeHeld = useCallback(
    (slot: BoardSlot) => {
      if (busy.current || slot.got) return;
      busy.current = true;
      take(slot, false, false);
    },
    [take],
  );
  const takeFromBox = useCallback(
    (slot: BoardSlot) => {
      if (busy.current || slot.got) return;
      busy.current = true;
      bringIntoView(slot.id);
      take(slot, false, true);
    },
    [bringIntoView, take],
  );

  const putDown = useCallback(() => {
    busy.current = false;
    setHand(null);
  }, []);
  const onLand = useCallback(() => setHand((now) => (now ? { ...now, landed: true } : now)), []);
  const onStill = useCallback(
    (slot: BoardSlot) => {
      tick(slot.id);
      setHand((now) => (now ? { ...now, ticked: true } : now));
    },
    [tick],
  );

  // Hand over once the board draws the tool itself. If it never does (the tick
  // was refused) the tool is not left in the air.
  const waiting = hand?.ticked ? hand.slot.id : null;
  const got = waiting !== null && isGot(waiting);
  useEffect(() => {
    if (waiting === null) return;
    const handOver = setTimeout(putDown, got ? 90 : 1200);
    return () => clearTimeout(handOver);
  }, [waiting, got, putDown]);

  const hanging = useMemo<Hanging>(
    () => ({ hand, finger, held, hangUp, takeHeld, takeFromBox }),
    [hand, finger, held, hangUp, takeHeld, takeFromBox],
  );
  return { hanging, putDown, onLand, onStill };
}
