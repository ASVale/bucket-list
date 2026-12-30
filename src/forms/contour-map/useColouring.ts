import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cancelAnimation, Easing, useAnimatedReaction, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';

/** How long the paint takes to run in, ring by ring. */
export const PAINT_MS = 1900;
const DATE_MS = 620;

export interface Painting {
  id: string;
  /** Where the brush went down, from the middle of its nest. */
  brush?: { x: number; y: number };
  /** Under the reading glass, held at this point of the map. */
  glass?: { x: number; y: number };
}

export interface Colouring {
  active: Painting | null;
  run: SharedValue<number>;
  /** The reading glass coming up. */
  lift: SharedValue<number>;
  /** Just finished: its date is being written. */
  fresh: string | null;
  writing: SharedValue<number>;
  today: string;
  /** Put the brush down. `stay`: it runs to the end by itself. */
  start(what: Painting, stay?: boolean): void;
  /** Lift the brush: what is not finished dries back to nothing. */
  lift_(): void;
  /** Ids painted here that the list has not heard about yet. */
  dry: ReadonlySet<string>;
}

/**
 * Colouring one in: hold and the paint runs, let go too soon and it goes back.
 * `onDone` is called once it is dry and the date is written, not before.
 */
export function useColouring(reduced: boolean, washes: (id: string) => number, onDone: (id: string) => void): Colouring {
  const run = useSharedValue(0);
  const lift = useSharedValue(0);
  const writing = useSharedValue(1);
  const steps = useSharedValue(1);
  const [active, setActive] = useState<Painting | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [dry, setDry] = useState<ReadonlySet<string>>(new Set());
  const [today, setToday] = useState(() => new Date().toISOString());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const held = useRef<Painting | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  // A small click as each ring is reached.
  const tick = useCallback(() => haptic.step(), []);
  useAnimatedReaction(
    () => Math.floor((run.get() / 0.68) * steps.get()),
    (now, before) => {
      if (before !== null && now > before && run.get() < 0.7) scheduleOnRN(tick);
    },
  );

  const finish = useCallback(() => {
    const what = held.current;
    if (!what) return;
    held.current = null;
    haptic.thud();
    setToday(new Date().toISOString());
    setDry((was) => new Set(was).add(what.id));
    writing.set(0);
    setFresh(what.id);
    writing.set(withDelay(what.glass ? 260 : 60, withTiming(1, { duration: reduced ? 1 : DATE_MS, easing: Easing.inOut(Easing.quad) })));
    // The glass is left a moment to look through, then goes.
    lift.set(withDelay(420, withTiming(0, { duration: 220 })));
    timers.current.push(
      setTimeout(() => {
        setActive(null);
        done.current(what.id);
      }, reduced ? 120 : 950),
      setTimeout(() => setFresh(null), 1600),
      // By now the list has it (or it was undone, and must not stay painted).
      setTimeout(() => setDry((was) => {
        const now = new Set(was);
        now.delete(what.id);
        return now;
      }), 1500),
    );
  }, [lift, reduced, writing]);

  const start = useCallback(
    (what: Painting) => {
      if (held.current) return;
      held.current = what;
      setActive(what);
      steps.set(washes(what.id));
      cancelAnimation(run);
      run.set(0);
      lift.set(0);
      if (what.glass) lift.set(withTiming(1, { duration: 240, easing: Easing.out(Easing.back(1.4)) }));
      haptic.tap();
      run.set(
        withDelay(what.glass && !reduced ? 140 : 0, withTiming(1, { duration: reduced ? 260 : PAINT_MS, easing: Easing.inOut(Easing.sin) }, (over) => {
          'worklet';
          if (over) scheduleOnRN(finish);
        })),
      );
    },
    [finish, lift, reduced, run, steps, washes],
  );

  const release = useCallback(() => {
    if (!held.current) return;
    held.current = null;
    cancelAnimation(run);
    lift.set(withTiming(0, { duration: 260 }));
    const back = Math.max(140, run.get() * 520);
    run.set(withTiming(0, { duration: back }));
    timers.current.push(setTimeout(() => {
      if (!held.current) setActive(null);
    }, back + 60));
  }, [lift, run]);

  return useMemo(
    () => ({ active, run, lift, fresh, writing, today, start, lift_: release, dry }),
    [active, run, lift, fresh, writing, today, start, release, dry],
  );
}
