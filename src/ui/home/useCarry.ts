import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { ViewInstance } from 'react-native';
import { Easing, scrollTo, useFrameCallback, useSharedValue, withTiming, type AnimatedRef, type FrameInfo, type SharedValue } from 'react-native-reanimated';
import type Animated from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { announce } from '@/ui/a11y/announce';

import type { Carry } from './grips';
import type { Spot } from './menu';
import { carried, putAt, pull, reachOf, sameOrder, stopsFor, targetsOf, type Held, type Ids, type Lay, type Place, type Tall } from './places';
import { moved } from './sections';

/** How the others make room, and how the one in the hand comes to rest. */
export const GLIDE = { duration: 200, easing: Easing.out(Easing.cubic) } as const;

interface InHand extends Held {
  /** How far up and down the page may take itself. */
  reach: readonly [number, number];
}
/** The one in the hand, or on its way from it, and the order its group would be in. */
interface Carried {
  id: string;
  group: string;
  ids: readonly string[];
}

/** Everything about picking a list up off a page and putting it down somewhere else in its group. */
export function useCarry({ groups, lay, tall, scroller, page, scroll, view, height, sides }: {
  groups: readonly Ids[];
  lay: Lay;
  tall: Tall;
  scroller: AnimatedRef<Animated.ScrollView>;
  /** What the lists can be seen through. */
  page: RefObject<ViewInstance | null>;
  scroll: SharedValue<number>;
  view: number;
  /** Of all there is to scroll. */
  height: RefObject<number>;
  /** How far over each edge of its lists one may be carried before it would be cut off. */
  sides: number;
}) {
  const [now, setNow] = useState<Carried | null>(null);
  const finger = useSharedValue<Spot>({ pageX: 0, pageY: 0 });
  const hand = useSharedValue<InHand | null>(null);
  const place = useSharedValue(0);
  /** Where what can be seen of the page starts in the window. Not known for a moment: till then it does not scroll by itself. */
  const top = useSharedValue<number | null>(null);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  /** 0 lying on the page, 1 in the hand. */
  const up = useSharedValue(0);
  /** Read as anything is put in its place: whether it is seen to go there. */
  const gliding = useRef(false);

  const latest = useRef({ groups, lay, tall, view, now });
  useEffect(() => {
    latest.current = { groups, lay, tall, view, now };
  });
  const turn = useRef(0);
  const before = useRef<readonly string[]>([]);

  const cross = useCallback((to: number) => {
    haptic.step();
    setNow((was) => was && { ...was, ids: putAt(before.current, was.id, to) });
  }, []);

  const frame = useFrameCallback(
    useCallback(
      ({ timeSincePreviousFrame }: FrameInfo) => {
        'worklet';
        const held = hand.get();
        if (!held) return;
        const at = finger.get();
        const from = top.get();
        const by = from === null ? 0 : pull(at.pageY - from, view) * Math.min(40, timeSincePreviousFrame ?? 0);
        // Only the way the finger has gone: one picked up near the edge stays where it is.
        if (by !== 0 && (at.pageY - held.finger.pageY) * by > 0) {
          const was = scroll.get();
          const to = by < 0 ? Math.max(was + by, Math.min(was, held.reach[0])) : Math.min(was + by, Math.max(was, held.reach[1]));
          if (to !== was) {
            scroll.set(to);
            scrollTo(scroller, 0, to, false);
          }
        }
        const next = carried(held, at, scroll.get());
        x.set(next.x);
        y.set(next.y);
        if (next.place !== place.get()) {
          place.set(next.place);
          scheduleOnRN(cross, next.place);
        }
      },
      [hand, finger, top, view, scroll, scroller, x, y, place, cross],
    ),
    false,
  );

  const settled = useCallback((which: number) => {
    if (turn.current !== which) return;
    gliding.current = false;
    setNow(null);
  }, []);

  /** Out of the hand, to where it belongs in an order. */
  const rest = useCallback(
    (ids: readonly string[]) => {
      const { groups: all, lay: layOut, tall: how, now: was } = latest.current;
      hand.set(null);
      frame.setActive(false);
      if (!was) return;
      const to = layOut(all.map((one) => (one.id === was.group ? { ...one, ids } : one)), how).lists[was.id];
      setNow({ ...was, ids });
      const which = ++turn.current;
      if (to) {
        x.set(withTiming(to.x, GLIDE));
        y.set(withTiming(to.y, GLIDE));
      }
      up.set(withTiming(0, GLIDE, () => {
        'worklet';
        scheduleOnRN(settled, which);
      }));
    },
    [hand, frame, x, y, up, settled],
  );

  const carry = useMemo<Carry>(
    () => ({
      finger,
      lift: (id, from) => {
        const { groups: all, lay: layOut, tall: how, view: seen } = latest.current;
        const group = all.find(({ ids }) => ids.includes(id));
        if (!group) return;
        const stops: Place[] = stopsFor(all, group.id, id, layOut, how);
        const at = group.ids.indexOf(id);
        const own = stops[at];
        const wide = Math.max(...Object.values(layOut(all, how).lists).map((one) => one.x + one.width));
        before.current = group.ids;
        gliding.current = true;
        turn.current++;
        finger.set(from);
        place.set(at);
        x.set(own.x);
        y.set(own.y);
        hand.set({
          from: { x: own.x, y: own.y },
          finger: from,
          scroll: scroll.get(),
          sides: [-sides, Math.max(wide - own.width, own.x) + sides],
          targets: targetsOf(stops),
          reach: reachOf(stops, seen, Math.max(0, height.current - seen)),
        });
        up.set(0);
        up.set(withTiming(1, { duration: 150 }));
        top.set(null);
        page.current?.measureInWindow((_, pageTop) => top.set(pageTop));
        const next = { id, group: group.id, ids: group.ids };
        // Known at once: it can be let go of before it has been drawn.
        latest.current.now = next;
        setNow(next);
        frame.setActive(true);
        haptic.tap();
      },
      drop: (at) => {
        const held = hand.get();
        const was = latest.current.now;
        if (!held || !was) return;
        // As far as the finger went, and not as far as had been drawn.
        const ids = putAt(before.current, was.id, carried(held, at, scroll.get()).place);
        rest(ids);
        if (sameOrder(ids, before.current)) return;
        haptic.thud();
        useStore.getState().reorderLists(ids);
      },
      putBack: () => {
        if (hand.get()) rest(before.current);
      },
    }),
    [finger, hand, place, scroll, x, y, up, top, page, height, sides, frame, rest],
  );

  // What it was being moved among has changed, or the shape of the page: nothing it was told still holds.
  const group = now && groups.find((one) => one.id === now.group);
  const same = !now || (group && [...group.ids].sort().join() === [...now.ids].sort().join());
  useEffect(() => {
    if (same) return;
    hand.set(null);
    frame.setActive(false);
    settled(turn.current);
  }, [same, hand, frame, settled]);
  useEffect(() => () => {
    if (hand.get()) carry.putBack();
  }, [lay, hand, carry]);

  /** A place earlier or later, for whoever does not drag. */
  const step = useCallback((id: string, title: string, by: -1 | 1) => {
    const ids = latest.current.groups.find((one) => one.ids.includes(id))?.ids ?? [];
    const next = moved(ids, id, by);
    if (!next) return announce(`${title} is ${by < 0 ? 'first' : 'last'} already`);
    gliding.current = true;
    const which = ++turn.current;
    setTimeout(() => settled(which), GLIDE.duration);
    haptic.step();
    useStore.getState().reorderLists(next);
    announce(`${title}, ${next.indexOf(id) + 1} of ${next.length}`);
  }, [settled]);

  const shown = now && same ? groups.map((one) => (one.id === now.group ? { ...one, ids: now.ids } : one)) : groups;
  return { carry, step, shown, held: now && same ? now.id : null, x, y, up, gliding };
}
