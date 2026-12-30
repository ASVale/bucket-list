import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Easing, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import type { ItemId } from '@/core';

import { haptic } from '../shared/haptics';
import type { Metrics } from './metrics';

const DARK_MS = 220;
/** The torch goes up and down the pile this many times, slower each time. */
const SWEEPS = [260, 340, 460];
const REST_MS = 420;

/** The cord is pulled, the lamp goes out, and a torch goes looking until it stops on one. */
export function useLuckyDip({ m, reduced, placeOf, about, slid, scrollTo, onFound }: {
  m: Metrics;
  reduced: boolean;
  placeOf(id: ItemId): { x: number; y: number; width: number; height: number } | null;
  about: SharedValue<ItemId>;
  slid: SharedValue<number>;
  /** Brings what is this far down into view, and says how far down the page is then. */
  scrollTo(y: number): number;
  onFound(id: ItemId): void;
}) {
  const dark = useSharedValue(0);
  const x = useSharedValue(m.width / 2);
  const y = useSharedValue(m.height / 2);
  const [on, setOn] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const latest = useRef({ placeOf, scrollTo, onFound });
  useEffect(() => {
    latest.current = { placeOf, scrollTo, onFound };
  });

  const clear = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clear, [clear]);
  const lampOn = useCallback(() => {
    clear();
    setOn(false);
    dark.set(withTiming(0, { duration: 320 }));
    slid.set(withTiming(0, { duration: 260 }));
  }, [clear, dark, slid]);

  const find = useCallback(
    (id: ItemId, tab: 'todo' | 'done') => {
      const spot = latest.current.placeOf(id);
      if (!spot) return;
      clear();
      const at = latest.current.scrollTo(spot.y);
      if (reduced) {
        timers.current.push(setTimeout(() => latest.current.onFound(id), 60));
        return;
      }
      setOn(true);
      about.set(id);
      slid.set(0);
      const [toX, toY] = [spot.x + spot.width / 2, m.listTop + spot.y - at + spot.height / 2];
      const [high, low] = [m.listTop + 60, m.height - 90];
      const glide = (duration: number) => ({ duration, easing: Easing.inOut(Easing.quad) });
      dark.set(withTiming(1, { duration: DARK_MS }));
      y.set(withSequence(withTiming(low, glide(SWEEPS[0])), withTiming(high, glide(SWEEPS[1])), withTiming(toY, { duration: SWEEPS[2], easing: Easing.out(Easing.cubic) })));
      const mid = m.width / 2;
      x.set(tab === 'todo' ? withTiming(toX, glide(300)) : withSequence(withTiming(m.width - 60, glide(SWEEPS[0])), withTiming(mid, glide(SWEEPS[1])), withTiming(toX, glide(SWEEPS[2]))));
      const whole = SWEEPS.reduce((sum, one) => sum + one, 0);
      let beat = 80;
      for (let gap = 70; beat < whole - 60; gap *= 1.16) {
        timers.current.push(setTimeout(haptic.step, beat));
        beat += gap;
      }
      timers.current.push(
        setTimeout(() => {
          haptic.thud();
          slid.set(withSpring(1, { damping: 13, stiffness: 190 }));
        }, whole),
        setTimeout(() => {
          setOn(false);
          slid.set(0);
          latest.current.onFound(id);
          dark.set(withTiming(0, { duration: 420 }));
        }, whole + REST_MS),
      );
    },
    [about, clear, dark, m, reduced, slid, x, y],
  );

  const beam = useMemo(() => ({ dark, x, y }), [dark, x, y]);
  return { find, on, stop: lampOn, beam };
}
