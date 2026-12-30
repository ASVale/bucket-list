import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Easing,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { ItemView } from '@/core';

import type { PickState } from '../engines/rows';
import { haptic } from '../shared/haptics';

/** Cards thumbed up and dropped back before one is chosen. */
export const RIFFLE = 4;
const FIRST_MS = 105;
const SLOWER_MS = 34;
const RISE_MS = 430;
const DROP_MS = 210;

/**
 * The randomiser's staging. The drawer is thumbed through, slowing down, and
 * then one card comes all the way up. The engine has already chosen; this
 * only decides when it may be seen.
 */
export function useLibrarian(pick: PickState, reveal: () => void, reduced: boolean) {
  /** How far through the drawer the thumb is: card `i` is up at `i + 0.5`. */
  const riffle = useSharedValue(0);
  /** The chosen card: 0 in the pocket, 1 all the way out. */
  const rise = useSharedValue(0);
  // The card's own copy, so that it can be put back after the engine lets go.
  const [card, setCard] = useState<ItemView | null>(null);
  const [out, setOut] = useState(false);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);
  useEffect(() => stop, [stop]);

  const latest = useRef({ pick, reveal });
  useEffect(() => {
    latest.current = { pick, reveal };
  });

  const { roll, phase } = pick;
  const wasOut = useRef(false);
  useEffect(() => {
    const later = (ms: number, run: () => void) => timers.current.add(setTimeout(run, ms));
    stop();
    if (phase === 'idle') {
      if (!wasOut.current) return;
      wasOut.current = false;
      rise.set(withTiming(0, { duration: DROP_MS, easing: Easing.in(Easing.quad) }));
      later(DROP_MS, () => {
        setCard(null);
        setOut(false);
      });
      return;
    }
    if (phase !== 'shuffling') return;

    const again = wasOut.current;
    wasOut.current = true;
    const { item } = latest.current.pick;
    if (again) rise.set(withTiming(0, { duration: DROP_MS, easing: Easing.in(Easing.quad) }));
    const begin = again ? DROP_MS : 0;
    if (reduced) {
      later(begin, () => {
        setOut(true);
        setCard(item);
        rise.set(withTiming(1, { duration: 200 }));
      });
      later(begin + 220, () => {
        haptic.thud();
        latest.current.reveal();
      });
      return;
    }
    let at = begin;
    riffle.set(0);
    later(begin, () => {
      setOut(true);
      riffle.set(
        withSequence(
          withTiming(1, { duration: FIRST_MS * 2, easing: Easing.linear }),
          ...Array.from({ length: RIFFLE - 1 }, (_, i) =>
            withTiming(i + 2, { duration: FIRST_MS + SLOWER_MS * (i + 1), easing: Easing.linear }),
          ),
        ),
      );
    });
    for (let i = 0; i < RIFFLE; i++) {
      later(at + 40, haptic.step);
      at += i === 0 ? FIRST_MS * 2 : FIRST_MS + SLOWER_MS * i;
    }
    // A beat with nothing showing, then the one.
    at += 90;
    later(at, () => {
      setCard(item);
      rise.set(withTiming(1, { duration: RISE_MS, easing: Easing.out(Easing.back(1.5)) }));
    });
    later(at + RISE_MS * 0.55, () => {
      haptic.thud();
      latest.current.reveal();
    });
  }, [roll, phase, reduced, riffle, rise, stop]);

  return { card, out, riffle, rise } satisfies {
    card: ItemView | null;
    out: boolean;
    riffle: SharedValue<number>;
    rise: SharedValue<number>;
  };
}
