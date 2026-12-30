import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Easing,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import { crooked } from './draw/ink';
import { thump } from './Impression';
import type { SlipMetrics } from './metrics';
import { lineOf, wobble, type Line } from './slip';

/** How far the stamp hangs over the paper at rest; 0 is touching it. */
export const REST_LIFT = 0.45;
export const REST_TURN = 13;

const TRAVEL_MS = 230;
/** The drop is short: a stamp is heavy. */
const DROP_MS = 95;
/** The least time it stays down, so that a tap still has weight. */
const DOWN_MS = 130;
const LIFT_MS = 230;
/** Held at least this long and the ink soaks in. */
const DEEP_MS = 420;
const HOME_MS = 480;

/** A row that has the date on it, though the list does not know yet. */
export interface Landing {
  id: string;
  /** Unset until the rubber touches the paper. */
  iso?: string;
}

/** Where the stamp is, and how it is held. Moved only by `useStamping`. */
export interface StampPose {
  /** 0 at its resting place, 1 at `x`, `y`. */
  away: SharedValue<number>;
  x: SharedValue<number>;
  y: SharedValue<number>;
  lift: SharedValue<number>;
  turn: SharedValue<number>;
  squash: SharedValue<number>;
}

/** The middle of a row's "Returned" cell, as the foot of the stamp meets it. */
export function footOn(index: number, scroll: number, m: SlipMetrics) {
  'worklet';
  return {
    x: m.columns.title + m.columns.returned / 2,
    y: m.listTop + (index + 0.5) * m.rowHeight - scroll + m.stampSize * 0.62,
  };
}

/**
 * The signature tick: the stamp swings over the row, drops, stays down while
 * it is held, and lifts off the date. Only then is `tick` called, with the
 * done state already on the paper.
 */
export function useStamping({ lines, metrics, scrollY, reduced, tick, onRecorded }: {
  lines: readonly Line[];
  metrics: SlipMetrics;
  scrollY: SharedValue<number>;
  reduced: boolean;
  tick(id: string): void;
  /** Just before the tick is reported: the row, and which line it was on. */
  onRecorded(id: string, index: number): void;
}) {
  const away = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lift = useSharedValue(REST_LIFT);
  const turn = useSharedValue(REST_TURN);
  const squash = useSharedValue(0);
  const pose = useMemo<StampPose>(() => ({ away, x, y, lift, turn, squash }), [away, x, y, lift, turn, squash]);
  /** How wet the newest date is. */
  const soak = useSharedValue(0);
  const jolt = useSharedValue(0);

  const [landing, setLanding] = useState<Landing | null>(null);
  /** Dates that were leant on, for as long as the page is open. */
  const [deep, setDeep] = useState<ReadonlySet<string>>(() => new Set());

  const owed = useRef<{ id: string; index: number } | null>(null);
  const busy = useRef(false);
  const held = useRef(false);
  const contactAt = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const latest = useRef({ lines, tick, onRecorded });
  useEffect(() => {
    latest.current = { lines, tick, onRecorded };
  });

  const later = useCallback((ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);

  const goHome = useCallback(() => {
    const ease = { duration: HOME_MS, easing: Easing.inOut(Easing.cubic) };
    away.set(withTiming(0, ease));
    turn.set(withTiming(REST_TURN, ease));
    lift.set(withSequence(withTiming(1, { duration: HOME_MS / 2 }), withTiming(REST_LIFT, { duration: HOME_MS / 2 })));
  }, [away, lift, turn]);

  const record = useCallback(() => {
    const row = owed.current;
    if (!row) return;
    owed.current = null;
    latest.current.onRecorded(row.id, row.index);
    latest.current.tick(row.id);
  }, []);

  const liftOff = useCallback(() => {
    const row = owed.current;
    if (!row) return;
    const leant = Date.now() - contactAt.current > DEEP_MS;
    if (leant) setDeep((all) => new Set(all).add(row.id));
    if (!reduced) {
      lift.set(withTiming(1.2, { duration: LIFT_MS, easing: Easing.out(Easing.cubic) }));
      turn.set(withTiming(turn.get() + 5, { duration: LIFT_MS, easing: Easing.out(Easing.quad) }));
      squash.set(withTiming(0, { duration: 80 }));
    }
    later(reduced ? 300 : LIFT_MS + 40, () => {
      record();
      soak.set(withTiming(leant ? 1 : 0, { duration: HOME_MS }));
      if (!reduced) goHome();
      later(HOME_MS + 60, () => {
        busy.current = false;
        setLanding(null);
      });
    });
  }, [goHome, later, lift, record, reduced, soak, squash, turn]);

  const contact = useCallback(() => {
    const row = owed.current;
    if (!row) return;
    contactAt.current = Date.now();
    haptic.slam();
    setLanding({ id: row.id, iso: new Date().toISOString() });
    if (reduced) {
      soak.set(0);
      liftOff();
      return;
    }
    thump(jolt);
    squash.set(withSequence(withTiming(1, { duration: 40 }), withTiming(0.45, { duration: 130 })));
    soak.set(0.5);
    soak.set(withDelay(DOWN_MS, withTiming(1, { duration: DEEP_MS })));
    later(DOWN_MS, () => {
      if (!held.current) liftOff();
      else later(DEEP_MS - DOWN_MS, () => held.current && haptic.step());
    });
  }, [jolt, later, liftOff, reduced, soak, squash]);

  /** Bring the stamp down on a row. Anything not waiting to be read is refused. */
  const strike = useCallback(
    (id: string, hold: boolean) => {
      const index = lineOf(id, latest.current.lines);
      const line = latest.current.lines[index];
      if (busy.current || line?.kind !== 'book' || line.row.status === 'done') return;
      busy.current = true;
      held.current = hold;
      contactAt.current = 0;
      owed.current = { id, index };
      setLanding({ id });
      if (reduced) {
        contact();
        return;
      }
      haptic.tap();
      const at = footOn(index, scrollY.get(), metrics);
      const off = crooked(id, 2.6 * metrics.s);
      const ease = { duration: TRAVEL_MS, easing: Easing.inOut(Easing.cubic) };
      if (away.get() > 0.5) {
        x.set(withTiming(at.x + off.x, ease));
        y.set(withTiming(at.y + off.y, ease));
      } else {
        x.set(at.x + off.x);
        y.set(at.y + off.y);
      }
      away.set(withTiming(1, ease));
      // It twists as it falls, and lands as crooked as the date it leaves.
      turn.set(
        withSequence(
          withTiming(off.turn - 7 - wobble(id, 4) * 3, ease),
          withTiming(off.turn, { duration: DROP_MS, easing: Easing.in(Easing.quad) }),
        ),
      );
      lift.set(
        withSequence(
          withTiming(1.45, { duration: TRAVEL_MS, easing: Easing.out(Easing.cubic) }),
          withTiming(0, { duration: DROP_MS, easing: Easing.in(Easing.cubic) }, (finished) => {
            'worklet';
            if (finished) scheduleOnRN(contact);
          }),
        ),
      );
    },
    [away, contact, lift, metrics, reduced, scrollY, turn, x, y],
  );

  /** The finger has come up. */
  const release = useCallback(() => {
    if (!held.current) return;
    held.current = false;
    // Not down yet, or only just: `contact` will see it was let go.
    if (contactAt.current && Date.now() - contactAt.current >= DOWN_MS) liftOff();
  }, [liftOff]);

  // Leaving with the stamp in the air must not lose the tick.
  useEffect(() => {
    const running = timers.current;
    return () => {
      running.forEach(clearTimeout);
      running.clear();
      record();
    };
  }, [record]);

  return { landing, deep, pose, soak, jolt, strike, release, goHome, isBusy: useCallback(() => busy.current, []) };
}
