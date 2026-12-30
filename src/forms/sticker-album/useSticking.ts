import { useCallback, useEffect, useRef, useState } from 'react';

import type { ItemId } from '@/core';

import type { BoardSlot } from '../engines/board';
import type { Rect } from './metrics';

/** A finger resting this long is a hold, not a tap. */
const HOLD_STARTS_MS = 120;

export interface InHand {
  slot: BoardSlot;
  rect: Rect;
  released: boolean;
  auto: boolean;
  /** Has touched the page, so the slot's outline is hidden under it. */
  landed: boolean;
  /** Has been reported as ticked; waiting for the page to show it stuck. */
  ticked: boolean;
  key: number;
}

/**
 * Tells a tap (open the item) from a hold (stick it in) and keeps track of the
 * one sticker that may be in the hand.
 */
export function useSticking({
  tick,
  open,
  isGot,
}: {
  tick(id: ItemId): void;
  open(id: ItemId): void;
  isGot(id: ItemId): boolean;
}) {
  const [inHand, setInHand] = useState<InHand | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** This touch has become a hold or a page turn, so it is no longer a tap. */
  const spent = useRef(false);
  const busy = useRef(false);
  const count = useRef(0);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => clear, [clear]);

  const take = useCallback((slot: BoardSlot, rect: Rect, auto: boolean) => {
    if (busy.current || slot.got) return;
    busy.current = true;
    count.current += 1;
    setInHand({ slot, rect, auto, released: false, landed: false, ticked: false, key: count.current });
  }, []);

  const putDown = useCallback(() => {
    busy.current = false;
    setInHand(null);
  }, []);

  const release = useCallback(() => {
    clear();
    setInHand((current) => (current && !current.auto ? { ...current, released: true } : current));
  }, [clear]);

  const onPressIn = useCallback(
    (slot: BoardSlot, rect: Rect) => {
      spent.current = false;
      clear();
      if (slot.got) return;
      timer.current = setTimeout(() => {
        if (busy.current) return;
        spent.current = true;
        take(slot, rect, false);
      }, HOLD_STARTS_MS);
    },
    [clear, take],
  );

  const onPress = useCallback(
    (slot: BoardSlot) => {
      clear();
      if (!spent.current) open(slot.id);
    },
    [clear, open],
  );

  /** The finger turned out to be turning the page. */
  const onTurnStart = useCallback(() => {
    spent.current = true;
    release();
  }, [release]);

  const onLand = useCallback(
    () => setInHand((current) => (current ? { ...current, landed: true } : current)),
    [],
  );
  const onStuck = useCallback(
    (slot: BoardSlot) => {
      tick(slot.id);
      setInHand((current) => (current ? { ...current, ticked: true } : current));
    },
    [tick],
  );

  // Hand over to the page once it shows the sticker itself. If it never does
  // (the tick was refused) the sticker is not left hanging.
  const waiting = inHand?.ticked ? inHand.slot.id : null;
  const got = waiting !== null && isGot(waiting);
  useEffect(() => {
    if (waiting === null) return;
    const handOver = setTimeout(putDown, got ? 80 : 1200);
    return () => clearTimeout(handOver);
  }, [waiting, got, putDown]);

  return { inHand, take, putDown, release, onPressIn, onPress, onTurnStart, onLand, onStuck };
}
