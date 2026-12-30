import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useFrameCallback,
  useSharedValue,
  withDecay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { boundsOf, ON_PER_PIXEL, type Bounds, type Lens } from './lens';
import { FRONT, type Eye } from './range/eye';
import type { Range } from './range/model';

export { boundsOf, focalFor, type Bounds, type Lens } from './lens';

/**
 * Where the eye is over the range, and everything that moves it: a finger
 * (sideways to glide along, up and down to go on into the hills or draw back
 * from them, two fingers for the lens), a throw, a flight to somewhere named.
 * The numbers live on the UI thread and React is told nothing of them: what has
 * to know that the eye has moved (the names) asks with `useMoved`.
 */
export interface Flight {
  x: SharedValue<number>;
  z: SharedValue<number>;
  zoom: SharedValue<number>;
  horizon: SharedValue<number>;
  drop: SharedValue<number>;
  /** Degrees of roll, into the turn. */
  bank: SharedValue<number>;
  lens: Lens;
  bounds: Bounds;
  /** Where the eye is this instant. */
  eye(): Eye;
  flyTo(to: { x: number; z: number; zoom?: number }, ms?: number): void;
  /** By steps, for the buttons: metres sideways, metres on, and a factor for the lens. */
  nudge(by: { x?: number; z?: number; zoom?: number }): void;
  /** Lay the picture out again: where the horizon is and how far the front ridge lies under it. */
  compose(horizon: number, drop: number, ms?: number): void;
  /** For a `GestureDetector` round the picture. */
  gesture: ReturnType<typeof useSimultaneousGestures>;
}

const KEPT = Platform.OS === 'web' ? 'none' : undefined;

const clampTo = (value: number, [low, high]: [number, number]) => {
  'worklet';
  return Math.min(high, Math.max(low, value));
};

export function useFlight(
  range: Range | null,
  lens: Lens,
  start: { x: number; z: number; zoom: number; horizon: number; drop: number },
  reduced: boolean,
  onTap: (x: number, y: number) => void,
): Flight {
  const x = useSharedValue(start.x);
  const z = useSharedValue(start.z);
  const zoom = useSharedValue(start.zoom);
  const horizon = useSharedValue(start.horizon);
  const drop = useSharedValue(start.drop);
  const bank = useSharedValue(0);

  const bounds = useMemo(() => boundsOf(range), [range]);
  const { focal } = lens;

  // ── A flight to somewhere ─────────────────────────────────────────────────
  const leg = useSharedValue(1);
  const from = useSharedValue({ x: start.x, z: start.z, zoom: start.zoom });
  const dest = useSharedValue({ x: start.x, z: start.z, zoom: start.zoom });
  const flying = useSharedValue(false);

  useAnimatedReaction(
    () => leg.get(),
    (t) => {
      if (!flying.get()) return;
      const a = from.get();
      const b = dest.get();
      x.set(a.x + (b.x - a.x) * t);
      z.set(a.z + (b.z - a.z) * t);
      // The lens draws back a little in the middle of a long leg, as a glider climbs to cross a valley.
      const far = Math.min(1, Math.abs(b.x - a.x) / 30000);
      const lift = 1 - 0.28 * far * Math.sin(Math.PI * t);
      zoom.set(Math.max(1, (a.zoom + (b.zoom - a.zoom) * t) * lift));
    },
  );

  const hold = useCallback(() => {
    'worklet';
    flying.set(false);
    cancelAnimation(leg);
    cancelAnimation(x);
    cancelAnimation(z);
    cancelAnimation(zoom);
  }, [flying, leg, x, z, zoom]);

  const flyTo = useCallback(
    (to: { x: number; z: number; zoom?: number }, ms = 1100) => {
      const target = {
        x: clampTo(to.x, bounds.x),
        z: clampTo(to.z, bounds.z),
        zoom: clampTo(to.zoom ?? zoom.get(), bounds.zoom),
      };
      cancelAnimation(x);
      cancelAnimation(z);
      cancelAnimation(zoom);
      if (reduced || ms <= 0) {
        flying.set(false);
        cancelAnimation(leg);
        x.set(target.x);
        z.set(target.z);
        zoom.set(target.zoom);
        return;
      }
      from.set({ x: x.get(), z: z.get(), zoom: zoom.get() });
      dest.set(target);
      flying.set(true);
      leg.set(0);
      leg.set(
        withTiming(1, { duration: ms, easing: Easing.inOut(Easing.cubic) }, (finished) => {
          'worklet';
          if (finished) flying.set(false);
        }),
      );
    },
    [bounds, dest, flying, from, leg, reduced, x, z, zoom],
  );

  const nudge = useCallback(
    (by: { x?: number; z?: number; zoom?: number }) =>
      flyTo({ x: x.get() + (by.x ?? 0), z: z.get() + (by.z ?? 0), zoom: zoom.get() * (by.zoom ?? 1) }, 420),
    [flyTo, x, z, zoom],
  );

  const compose = useCallback(
    (toHorizon: number, toDrop: number, ms = 520) => {
      if (reduced || ms <= 0) {
        horizon.set(toHorizon);
        drop.set(toDrop);
        return;
      }
      const easing = Easing.out(Easing.cubic);
      horizon.set(withTiming(toHorizon, { duration: ms, easing }));
      drop.set(withTiming(toDrop, { duration: ms, easing }));
    },
    [drop, horizon, reduced],
  );

  // New ground: stay inside it.
  useEffect(() => {
    if (!range) return;
    x.set(clampTo(x.get(), bounds.x));
    z.set(clampTo(z.get(), bounds.z));
  }, [range, bounds, x, z]);

  // ── A little bank into the turn ───────────────────────────────────────────
  const lastX = useSharedValue(start.x);
  useFrameCallback((frame) => {
    'worklet';
    const now = x.get();
    const dt = Math.max(1, frame.timeSincePreviousFrame ?? 16) / 1000;
    const speed = (((now - lastX.get()) / dt) * focal * zoom.get()) / FRONT;
    lastX.set(now);
    const lean = reduced ? 0 : Math.max(-1, Math.min(1, speed / 2200)) * 3.4;
    const was = bank.get();
    const next = was + (lean - was) * Math.min(1, dt * 7);
    if (Math.abs(next - was) > 0.002) bank.set(next);
    else if (lean === 0 && was !== 0 && Math.abs(was) < 0.01) bank.set(0);
  });

  // ── Fingers ───────────────────────────────────────────────────────────────
  const pan = usePanGesture({
    // The picture is the finger's to move, every way. On the web the detector's own `touchAction` is lost
    // whenever the gesture is set again (Gesture Handler 3), and the browser would take the drag for itself.
    // @ts-expect-error -- taken, but not in the published type
    touchAction: KEPT,
    maxPointers: 2,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      hold();
    },
    onUpdate: (event) => {
      'worklet';
      const perPixel = FRONT / (focal * zoom.get());
      x.set(clampTo(x.get() - event.changeX * perPixel, bounds.x));
      z.set(clampTo(z.get() + (event.changeY * ON_PER_PIXEL) / zoom.get(), bounds.z));
    },
    onDeactivate: (event) => {
      'worklet';
      if (reduced) return;
      const perPixel = FRONT / (focal * zoom.get());
      if (Math.abs(event.velocityX) > 90) {
        x.set(withDecay({ velocity: -event.velocityX * perPixel, deceleration: 0.9972, clamp: bounds.x }));
      }
      if (Math.abs(event.velocityY) > 140) {
        z.set(withDecay({ velocity: (event.velocityY * ON_PER_PIXEL) / zoom.get(), deceleration: 0.995, clamp: bounds.z }));
      }
    },
  });

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      hold();
    },
    onUpdate: (event) => {
      'worklet';
      zoom.set(clampTo(zoom.get() * event.scaleChange, bounds.zoom));
    },
  });

  const tap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: (event) => {
      onTap(event.x, event.y);
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch, tap);

  const eye = useCallback(
    (): Eye => ({ x: x.get(), z: z.get(), zoom: zoom.get(), horizon: horizon.get(), drop: drop.get() }),
    [drop, horizon, x, z, zoom],
  );

  return useMemo(
    () => ({ x, z, zoom, horizon, drop, bank, lens, bounds, eye, flyTo, nudge, compose, gesture }),
    [bank, bounds, compose, drop, eye, flyTo, gesture, horizon, lens, nudge, x, z, zoom],
  );
}

/**
 * Goes up whenever the eye has moved enough to matter, a few times a second at
 * most. Only what calls this is drawn again for it: the names, and the index
 * that says which part of the range lies ahead.
 */
export function useMoved(flight: Flight): Eye | null {
  const { x, z, zoom, horizon, drop } = flight;
  // Where the eye was when last looked for: read between renders and never during one.
  const [seen, setSeen] = useState<Eye | null>(null);
  useEffect(() => {
    const first = setTimeout(() => setSeen(flight.eye()), 0);
    return () => clearTimeout(first);
  }, [flight]);
  const waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const note = useCallback(() => {
    if (waiting.current !== undefined) return;
    waiting.current = setTimeout(() => {
      waiting.current = undefined;
      setSeen(flight.eye());
    }, 110);
  }, [flight]);
  useEffect(() => () => clearTimeout(waiting.current), []);
  useAnimatedReaction(
    // Told when the front ridge has moved about a dozen pixels, not for every one.
    () =>
      Math.round(x.get() / 160) * 31 + Math.round(z.get() / 300) * 17 + Math.round(zoom.get() * 12) * 7 +
      Math.round(horizon.get() / 12) + Math.round(drop.get() / 12) * 3,
    (now, before) => {
      if (now !== before) scheduleOnRN(note);
    },
  );
  return seen;
}
