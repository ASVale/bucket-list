import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import { cancelAnimation, Easing, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';

import { moment } from './moment';
import { clamp, felt, heldAt, letGoAt, speedOf, type Touch } from './paper';
import { hung, leftAt, pageOn, passed, turnedBy, turnedTo, type Turning } from './turning';

/** One sheet, from lying flat to gone over. */
const ONE = 640;
/** Each more of a riffle. */
const MORE = 110;
/** A press this soon after a drag was the end of the drag. */
const SETTLES = 250;
/** A finger that has moved this far, in points, is not pressing anything. */
const BEGINS = 10;
/** Across counts for more than up: the same thumb goes less far that way. */
const ACROSS = 1.4;
/** The first page has nothing before it, and gives this many points. */
const NUDGE = 10;

export interface Flip {
  turning: Turning;
  /** A page is off the one below, by a finger or on its way. */
  moving: boolean;
  to: (page: number) => void;
  by: (pages: number) => void;
  /** False for a press that is the end of a drag, or that lands on a page going past. */
  mayPress: () => boolean;
}

/**
 * The sheets on the wire and whatever is turning them. `keys` names the pages in
 * order: when it changes, the page being looked at stays the one on top.
 */
export function useFlip({ keys, start, height, reduced, onLand }: {
  keys: readonly string[];
  start: number;
  /** Of a page: how far a finger has to go. */
  height: number;
  reduced: boolean;
  /** A page has been turned to and has come to rest. */
  onLand?: (page: number) => void;
}) {
  const [turning, setTurning] = useState(() => hung(keys.length, start));
  const [moving, setMoving] = useState(false);
  /** The truth between renders: two presses can come before one. */
  const now = useRef(turning);
  /** The finger that is down, or has just gone up, was dragging. */
  const dragged = useRef(false);
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pos = useSharedValue(0);
  const nudge = useSharedValue(0);
  const goal = useSharedValue(0);
  /** The places of the first page and the last. */
  const first = useSharedValue(-start);
  const last = useSharedValue(keys.length - 1 - start);

  /** Counts the times the sheets were hung afresh, with nothing on its way any more. */
  const [afresh, setAfresh] = useState(0);
  const [had, setHad] = useState(keys);
  if (had !== keys) {
    setHad(keys);
    const at = keys.indexOf(had[pageOn(turning)] ?? '');
    setTurning(hung(keys.length, at < 0 ? keys.length - 1 : at));
    setAfresh((times) => times + 1);
    setMoving(false);
  }

  useLayoutEffect(() => {
    now.current = turning;
    const page = pageOn(turning);
    first.set(turning.at - page);
    last.set(turning.at + turning.count - 1 - page);
  }, [turning, first, last]);
  useLayoutEffect(() => {
    if (afresh === 0) return;
    goal.set(now.current.at);
    cancelAnimation(pos);
    pos.set(now.current.at);
  }, [afresh, goal, pos]);

  const landed = useRef(onLand);
  useEffect(() => {
    landed.current = onLand;
  }, [onLand]);

  const put = useCallback((next: Turning) => {
    now.current = next;
    setTurning(next);
  }, []);
  const onRest = useCallback((place: number) => {
    if (now.current.at !== place) return;
    setMoving(false);
    landed.current?.(pageOn(now.current));
  }, []);
  const onPass = useCallback((place: number) => put(passed(now.current, place)), [put]);

  useAnimatedReaction(
    () => Math.floor(pos.get() + 1e-4),
    (place, before) => {
      if (before !== null && place !== before) scheduleOnRN(onPass, place);
    },
  );

  /** On from wherever it is to a place. */
  const settle = useCallback((place: number, thrown: boolean) => {
    'worklet';
    goal.set(place);
    const far = Math.abs(place - pos.get());
    if (far < 1e-4) {
      pos.set(place);
      scheduleOnRN(onRest, place);
      return;
    }
    const resting = !thrown && Math.abs(pos.get() - Math.round(pos.get())) < 1e-3;
    const duration = thrown ? 160 + 360 * Math.min(1, far) : (resting ? ONE : 200 + 300 * Math.min(1, far)) + MORE * Math.max(0, Math.ceil(far) - 1);
    pos.set(withTiming(place, { duration, easing: resting ? Easing.bezier(0.42, 0.02, 0.32, 1) : Easing.out(Easing.quad) }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(onRest, place);
    }));
  }, [goal, pos, onRest]);

  const turn = useCallback((next: Turning) => {
    if (next === now.current) return;
    haptic.step();
    if (reduced) {
      const still = hung(next.count, pageOn(next));
      put(still);
      setAfresh((times) => times + 1);
      landed.current?.(pageOn(still));
      return;
    }
    setMoving(true);
    put(next);
    settle(next.at, false);
  }, [put, reduced, settle]);

  const flip = useMemo<Flip>(() => ({
    turning,
    moving,
    to: (page) => turn(turnedTo(now.current, page)),
    by: (pages) => turn(turnedBy(now.current, pages)),
    mayPress: () => !moving && !dragged.current,
  }), [turning, moving, turn]);

  /** A finger came down. */
  const onTouch = useCallback(() => {
    dragged.current = false;
    clearTimeout(settling.current);
  }, []);
  const onDrag = useCallback(() => {
    dragged.current = true;
    if (!reduced) setMoving(true);
  }, [reduced]);
  const onLeft = useCallback((place: number) => {
    // What is under the finger may be told of a press a moment after.
    settling.current = setTimeout(() => {
      dragged.current = false;
    }, SETTLES);
    const next = leftAt(now.current, place);
    if (next === now.current) return;
    haptic.step();
    if (reduced) turn(next);
    else put(next);
  }, [put, reduced, turn]);
  useEffect(() => () => clearTimeout(settling.current), []);

  const from = useSharedValue(0);
  /** Where it was going when it was taken hold of. */
  const going = useSharedValue(0);
  const upright = useSharedValue(true);
  /** The finger's last moments, and where it came down. */
  const touches = useSharedValue<Touch[]>([]);
  const down = useSharedValue<Touch>({ at: 0, x: 0, y: 0 });
  /** What the hand had moved before it counted as a drag. */
  const slack = useSharedValue(0);
  /** How far up it has gone, in points; across, how far to the left. */
  const goneTo = (x: number, y: number): number => {
    'worklet';
    return upright.get() ? down.get().y - y : down.get().x - x;
  };
  const pullOn = (gone: number): number => {
    'worklet';
    return ((gone - slack.get()) * (upright.get() ? 1 : ACROSS)) / height;
  };
  const pan = usePanGesture({
    activeOffsetX: [-BEGINS, BEGINS],
    activeOffsetY: [-BEGINS, BEGINS],
    maxPointers: 1,
    onBegin: ({ absoluteX: x, absoluteY: y }) => {
      'worklet';
      const now = { at: moment(), x, y };
      down.set(now);
      touches.set([now]);
      scheduleOnRN(onTouch);
    },
    onActivate: ({ absoluteX: x, absoluteY: y }) => {
      'worklet';
      // Caught wherever it has got to.
      going.set(goal.get());
      cancelAnimation(pos);
      from.set(pos.get());
      upright.set(Math.abs(y - down.get().y) >= Math.abs(x - down.get().x));
      slack.set(clamp(goneTo(x, y), -BEGINS, BEGINS));
      touches.set(felt(touches.get(), { at: moment(), x, y }));
      scheduleOnRN(onDrag);
    },
    onUpdate: ({ absoluteX: x, absoluteY: y }) => {
      'worklet';
      touches.set(felt(touches.get(), { at: moment(), x, y }));
      if (reduced) return;
      const pull = pullOn(goneTo(x, y));
      pos.set(heldAt(from.get(), pull, first.get(), last.get()));
      nudge.set(from.get() <= first.get() && pull < 0 ? NUDGE * (1 - Math.exp(pull * 8)) : 0);
    },
    onDeactivate: ({ absoluteX: x, absoluteY: y, canceled }) => {
      'worklet';
      nudge.set(withTiming(0, { duration: 180 }));
      const now = moment();
      const speed = speedOf(felt(touches.get(), { at: now, x, y }), now);
      const gone = goneTo(x, y);
      const place = canceled ? going.get() : letGoAt({
        from: from.get(), goal: going.get(), gone, pull: pullOn(gone), speed: upright.get() ? -speed.y : -speed.x, first: first.get(), last: last.get(),
      });
      scheduleOnRN(onLeft, place);
      if (!reduced) settle(place, true);
    },
  });

  return { flip, pos, nudge, pan, dragged };
}
