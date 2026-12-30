import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Easing, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import type { ItemView } from '@/core';

import type { ListFormActions } from '../contract';
import type { Rack } from '../engines/rack';
import { lookOf } from './look';
import type { Stage } from './stage';
import type { Camera } from './useCamera';

/** Before the move is known, `progress` must read as "not started". */
const NOT_YET = Number.MAX_SAFE_INTEGER;

/**
 * Carries a vial to its new place when the rack re-orders: after a fill, an
 * undo, or "make it next".
 *
 * The order of events is what keeps the hand-over clean. After a fill, the
 * carried drawing takes over from the shelf's while the vial is still where it
 * was, and only then is the item ticked; so when the new order arrives the
 * vial is already in the air. The shelves draw it again in the frame it lands.
 */
export function useCarry(
  rack: Rack,
  stage: Stage,
  camera: Camera,
  reduced: boolean,
  actions: ListFormActions,
  perShelf: number,
) {
  const { carried, progress, pouringId } = stage;
  const [carriedItem, setCarriedItem] = useState<ItemView | null>(null);
  const latest = useRef({ rack, actions });
  useEffect(() => {
    latest.current = { rack, actions };
  });

  const finishPour = useRef<() => void>(() => {});
  const bindFinish = useCallback((finish: () => void) => {
    finishPour.current = finish;
  }, []);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cancelTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => cancelTimers, [cancelTimers]);

  const onCorked = useCallback(
    (id: string) => {
      const slot = latest.current.rack.slotOf(id);
      const item = latest.current.rack.order[slot];
      const finish = finishPour.current;
      if (!item || item.status === 'done') {
        scheduleOnUI(finish);
        return;
      }
      const filled: ItemView = { ...item, status: 'done' };
      setCarriedItem(filled);
      cancelTimers();
      timers.current = [
        // Once the label has rendered, lift the vial off the shelf…
        setTimeout(() => {
          carried.set({
            look: lookOf(filled), key: NOT_YET, from: slot, to: slot, wasFilled: true, isFilled: true,
          });
        }, 40),
        // …and tell the host.
        setTimeout(() => latest.current.actions.tick(id), 110),
        // If the host turned it down, put everything back.
        setTimeout(() => {
          carried.set(null);
          scheduleOnUI(finish);
        }, 1600),
      ];
    },
    [carried, cancelTimers],
  );

  const { move } = rack;
  const key = move?.key ?? 0;
  // The label has to be right in the same render the move arrives in.
  const [labelledFor, setLabelledFor] = useState(0);
  if (move && key !== labelledFor) {
    setLabelledFor(key);
    setCarriedItem(rack.order[move.to]);
  }
  useLayoutEffect(() => {
    if (!move) return;
    cancelTimers();
    const look = lookOf(rack.order[move.to]);
    const finish = finishPour.current;
    const stays = move.from === move.to;
    scheduleOnUI(() => {
      'worklet';
      const poured = pouringId.value === move.id;
      const land = () => {
        'worklet';
        carried.set(null);
        if (poured) finish();
      };
      progress.set(move.key - 1);
      if (reduced || (stays && poured)) {
        progress.set(move.key);
        land();
        return;
      }
      carried.set({
        look,
        key: move.key,
        from: move.from,
        to: move.to,
        wasFilled: poured || move.wasFilled,
        isFilled: move.isFilled,
      });
      camera.show(Math.floor(move.to / perShelf), 380);
      // A tick must be settled before the host raises its sheet (about 0.5 s).
      const duration = poured ? 430 : 620;
      progress.set(withDelay(
        24,
        withTiming(move.key, { duration, easing: Easing.inOut(Easing.cubic) }, (done) => {
          if (done) land();
        }),
      ));
    });
    // Runs once per move; everything else it reads is current for that move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { carriedItem, onCorked, bindFinish };
}
