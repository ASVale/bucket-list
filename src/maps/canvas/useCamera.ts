import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { clusterLevel } from '../geo/cluster';
import { clampView, flightAt, zoomAbout, type View, type ViewLimits } from '../geo/view';

/**
 * Where a flat map is looking. The three numbers live on the UI thread and
 * are all that changes while a finger is down; React hears about it only when
 * the map comes to rest (`settled`) or crosses a step of zoom (`level`).
 */
export interface Camera {
  k: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  limits: ViewLimits;
  /** True while the map is being zoomed or flown (see FlatMap: edges are drawn plainly until it rests). */
  moving: SharedValue<boolean>;
  /** The view the map last came to rest on. */
  settled: View;
  /** Zoom, in thirds of a doubling: what clusters and lettering are worked out for. */
  level: number;
  /** Fly there. Under reduced motion it is simply there. */
  flyTo(view: View, ms?: number): void;
  zoomBy(factor: number): void;
  /** Stop any flight or glide (worklet). */
  hold(): void;
  /** Tell React the map has come to rest (worklet). */
  rest(): void;
  current(): View;
}

export function useCamera(limits: ViewLimits, home: View, reduced: boolean): Camera {
  const k = useSharedValue(home.k);
  const tx = useSharedValue(home.tx);
  const ty = useSharedValue(home.ty);
  const flight = useSharedValue(1);
  const from = useSharedValue<View>(home);
  const dest = useSharedValue<View>(home);
  const flying = useSharedValue(false);
  const moving = useSharedValue(false);

  // Where the map rests, remembered with the sheet it was reached on: a new
  // sheet starts from its home. A sheet is the same one while it opens on the
  // same view of the same size of screen, so that laying it out again because
  // something on the list changed (a tick, a new "next") leaves the map where
  // the person had put it.
  const sheet = `${home.k}:${home.tx}:${home.ty}:${limits.width}:${limits.height}`;
  const [rested, setRested] = useState({ home: sheet, view: home });
  if (rested.home !== sheet) setRested({ home: sheet, view: home });
  const settled = rested.home === sheet ? rested.view : home;
  const [level, setLevel] = useState(() => clusterLevel(home.k));

  const settle = useCallback((zoom: number, x: number, y: number) => {
    setRested((was) =>
      was.view.k === zoom && was.view.tx === x && was.view.ty === y ? was : { home: was.home, view: { k: zoom, tx: x, ty: y } },
    );
  }, []);

  const rest = useCallback(() => {
    'worklet';
    moving.set(false);
    scheduleOnRN(settle, k.get(), tx.get(), ty.get());
  }, [k, moving, settle, tx, ty]);

  const hold = useCallback(() => {
    'worklet';
    flying.set(false);
    cancelAnimation(flight);
    cancelAnimation(tx);
    cancelAnimation(ty);
    cancelAnimation(k);
  }, [flight, flying, k, tx, ty]);

  useAnimatedReaction(
    () => flight.get(),
    (t) => {
      if (!flying.get()) return;
      const view = clampView(flightAt(from.get(), dest.get(), t, limits), limits);
      k.set(view.k);
      tx.set(view.tx);
      ty.set(view.ty);
    },
    [limits],
  );

  // A fast pinch crosses several steps of zoom in a few frames. React is told
  // of the latest one at most every 80 ms, and as a transition, so gathering
  // the pins again never holds up the frame the fingers are waiting for.
  const latest = useRef(level);
  const waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const noteLevel = useCallback((now: number) => {
    latest.current = now;
    if (waiting.current !== undefined) return;
    waiting.current = setTimeout(() => {
      waiting.current = undefined;
      startTransition(() => setLevel(latest.current));
    }, 80);
  }, []);
  useEffect(() => () => clearTimeout(waiting.current), []);
  useAnimatedReaction(
    () => clusterLevel(k.get()),
    (now, before) => {
      if (now !== before) scheduleOnRN(noteLevel, now);
    },
  );

  const current = useCallback((): View => ({ k: k.get(), tx: tx.get(), ty: ty.get() }), [k, tx, ty]);

  const place = useCallback(
    (view: View) => {
      const to = clampView(view, limits);
      flying.set(false);
      cancelAnimation(flight);
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(k);
      k.set(to.k);
      tx.set(to.tx);
      ty.set(to.ty);
      moving.set(false);
      return to;
    },
    [flight, flying, k, limits, moving, tx, ty],
  );
  const jumpTo = useCallback(
    (view: View) => {
      const to = place(view);
      settle(to.k, to.tx, to.ty);
    },
    [place, settle],
  );

  const flyTo = useCallback(
    (view: View, ms = 900) => {
      if (reduced || ms <= 0) {
        jumpTo(view);
        return;
      }
      const to = clampView(view, limits);
      cancelAnimation(tx);
      cancelAnimation(ty);
      cancelAnimation(k);
      from.set({ k: k.get(), tx: tx.get(), ty: ty.get() });
      dest.set(to);
      flying.set(true);
      moving.set(true);
      flight.set(0);
      flight.set(
        withTiming(1, { duration: ms, easing: Easing.inOut(Easing.cubic) }, (finished) => {
          'worklet';
          if (!finished) return;
          // The flight says it is over before its last step has been taken (the
          // step is taken by the reaction above, which no longer listens once
          // `flying` is off). On a slow frame that step is a long one, and the
          // map stopped short of where it was said to have settled: land it here.
          const end = dest.get();
          k.set(end.k);
          tx.set(end.tx);
          ty.set(end.ty);
          flying.set(false);
          moving.set(false);
          scheduleOnRN(settle, end.k, end.tx, end.ty);
        }),
      );
    },
    [dest, flight, flying, from, jumpTo, k, limits, moving, reduced, settle, tx, ty],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      flyTo(zoomAbout(current(), factor, limits.width / 2, limits.height / 2, limits), 260);
    },
    [current, flyTo, limits],
  );

  // A new sheet (the window changed, or the shapes arrived): start from its home.
  // The same sheet with new limits (something now covers more of it, or less):
  // stay where it is, as far as they allow.
  const startedFrom = useRef<string | null>(null);
  useEffect(() => {
    if (startedFrom.current !== sheet) {
      startedFrom.current = sheet;
      place(home);
      return;
    }
    if (flying.get()) {
      // On its way somewhere: let it go on, to as near there as the new limits allow.
      dest.set(clampView(dest.get(), limits));
      return;
    }
    const now = current();
    const to = clampView(now, limits);
    if (to.k === now.k && to.tx === now.tx && to.ty === now.ty) return;
    // On the next frame, once whatever changed the limits has been drawn.
    const frame = requestAnimationFrame(() => flyTo(to, 280));
    return () => cancelAnimationFrame(frame);
  }, [sheet, home, place, current, flyTo, limits, flying, dest]);

  return useMemo(
    () => ({ k, tx, ty, limits, moving, settled, level, flyTo, zoomBy, hold, rest, current }),
    [current, flyTo, hold, k, level, limits, moving, rest, settled, tx, ty, zoomBy],
  );
}
