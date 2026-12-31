/**
 * How things on a card move.
 *
 * A card has one clock, `useArrive`: milliseconds since the card came on show.
 * Everything that arrives reads that one number and works out where it should
 * be, so nothing is started, timed or measured when the card is tapped to: it
 * is all in place beforehand and the clock simply runs. With motion turned
 * down the clock starts at its end, which is the finished picture.
 *
 * Only transforms and opacity are animated here. Nothing changes size, and
 * nothing is added or taken away while a card is on show.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { haptic } from '@/forms/shared/haptics';

import type { CardPlace } from '../Story';
import { Part, useOrigin, type Box, type PartProps } from './Card';

/** A card's clock: milliseconds since it came on show, stopping at the length of its arrival. */
export type Clock = SharedValue<number>;

/** How long after a card is turned away from its clock goes back to the start, out of the way of the turn itself. */
const REWIND_AFTER = 600;

/**
 * The clock of a card's arrival. It runs once, from nothing to `ms`, when the
 * card becomes the one on show, and waits while a finger holds the card still.
 * Turned away from, it goes back to the start so that coming back plays it
 * again. With motion turned down it is at `ms` from the first.
 */
export function useArrive({ active, reduced, held, index, front }: Pick<CardPlace, 'active' | 'reduced' | 'held' | 'index' | 'front'>, ms: number): Clock {
  const clock = useSharedValue(reduced ? ms : 0);
  const staged = front !== undefined;
  // On the stage the clock hangs on the stage's own number, not on React: it starts in the frame of the tap,
  // on the thread that felt it, and is wound back by itself once the card has been turned away from.
  useAnimatedReaction(
    () => (front ? front.value === index : null),
    (on, was) => {
      if (on === null || reduced || on === was) return;
      if (on) {
        const left = Math.max(0, ms - clock.get());
        clock.set(withTiming(ms, { duration: left, easing: Easing.linear }));
      } else if (was) {
        clock.set(withDelay(REWIND_AFTER, withTiming(0, { duration: 0 })));
      }
    },
    [front, index, reduced, ms],
  );
  // Before the frame is drawn, so the arrival starts with the card and not a frame after it.
  useLayoutEffect(() => {
    if (reduced) {
      cancelAnimation(clock);
      clock.set(ms);
      return;
    }
    if (staged) {
      // Only the hold is React's to say.
      if (held) cancelAnimation(clock);
      else if (front.get() === index) {
        const left = Math.max(0, ms - clock.get());
        if (left > 0) clock.set(withTiming(ms, { duration: left, easing: Easing.linear }));
      }
      return;
    }
    if (!active) {
      // Turned away from: it stops where it is, and is wound back once the turn is over.
      cancelAnimation(clock);
      return;
    }
    if (held) {
      cancelAnimation(clock);
      return;
    }
    const left = Math.max(0, ms - clock.get());
    if (left > 0) clock.set(withTiming(ms, { duration: left, easing: Easing.linear }));
  }, [active, reduced, held, ms, clock, staged, front, index]);
  useEffect(() => {
    if (active || reduced || staged) return;
    const timer = setTimeout(() => {
      cancelAnimation(clock);
      clock.set(0);
    }, REWIND_AFTER);
    return () => clearTimeout(timer);
  }, [active, reduced, staged, clock]);
  return clock;
}

/** How far through a stretch of the clock: 0 before `at`, 1 from `at + ms`. */
export function span(now: number, at: number, ms: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (now - at) / ms));
}

/** Quick, then gentle. */
export function easeOut(k: number): number {
  'worklet';
  return 1 - (1 - k) * (1 - k) * (1 - k);
}

/** The ways a thing can arrive, and how long each takes. They are the prototype's. */
export const ENTER = {
  /** Comes up a little as it appears: words. */
  rise: 500,
  fade: 500,
  /** Falls into place from above and settles: something put on a shelf. */
  drop: 620,
  /** A shorter fall with a little squash: a mat, a card, a slip. */
  land: 460,
  /** Swings on what it hangs from until it is still. Pivot at the top. */
  sway: 1600,
  /** Comes down hard and a touch too big: a rubber stamp. */
  thump: 260,
  /** Slapped on: a sticker, a label. */
  slap: 340,
} as const;
export type Enter = keyof typeof ENTER;

/** The style of something arriving `kind`-wise from `at` on the clock. `u` is the stage's point; `turn` is the angle it rests at. */
export function entering(kind: Enter, now: number, at: number, u: number, turn = 0) {
  'worklet';
  const k = span(now, at, ENTER[kind]);
  const rotate = `${turn}deg`;
  switch (kind) {
    case 'rise': {
      const e = easeOut(k);
      return { opacity: e, transform: [{ translateY: (1 - e) * 12 * u }, { rotate }] };
    }
    case 'fade':
      return { opacity: easeOut(k), transform: [{ translateY: 0 }, { rotate }] };
    case 'drop': {
      const e = easeOut(k);
      return {
        opacity: interpolate(e, [0, 0.6], [0, 1], 'clamp'),
        transform: [{ translateY: interpolate(e, [0, 0.6, 0.8, 1], [-46, 5, -2, 0]) * u }, { rotate }],
      };
    }
    case 'land': {
      const e = easeOut(k);
      return {
        opacity: interpolate(e, [0, 0.65], [0, 1], 'clamp'),
        transform: [{ translateY: interpolate(e, [0, 0.65, 0.82, 1], [-34, 3, -1.5, 0]) * u }, { rotate }, { scale: interpolate(e, [0, 0.65], [1.04, 1], 'clamp') }],
      };
    }
    case 'sway': {
      const e = easeOut(k);
      return { opacity: 1, transform: [{ translateY: 0 }, { rotate: `${turn + interpolate(e, [0, 0.4, 0.7, 1], [-4, 2.2, -1, 0])}deg` }] };
    }
    case 'thump': {
      const e = easeOut(k);
      return { opacity: interpolate(e, [0, 0.55], [0, 1], 'clamp'), transform: [{ translateY: 0 }, { rotate }, { scale: interpolate(e, [0, 0.55, 1], [1.7, 0.95, 1]) }] };
    }
    default: {
      const e = easeOut(k);
      return {
        opacity: interpolate(e, [0, 0.6], [0, 1], 'clamp'),
        transform: [{ translateY: interpolate(e, [0, 0.6], [-26, 0], 'clamp') * u }, { rotate }, { scale: interpolate(e, [0, 0.6, 1], [1.14, 0.975, 1]) }],
      };
    }
  }
}

/** The animated style of something arriving. For a known handful of things; for a list of them use `Arrive`. */
export function useEnter(clock: Clock, kind: Enter, at: number, turn = 0) {
  const { u } = useOrigin();
  // Most of a card is waiting or has landed for most of its arrival. Handing back the very same style then
  // means that nothing is written for it: in the frame of the turn, that is nearly everything on the card.
  const [waiting, landed] = useMemo(() => [entering(kind, at, at, u, turn), entering(kind, at + ENTER[kind], at, u, turn)], [kind, at, u, turn]);
  const over = at + ENTER[kind];
  return useAnimatedStyle(() => (clock.value <= at ? waiting : clock.value >= over ? landed : entering(kind, clock.value, at, u, turn)));
}

/** A `Part` that arrives: `kind` of entrance, starting `at` milliseconds on the card's clock. */
export const Arrive = memo(function Arrive({ clock, kind, at, turn, ...part }: Omit<PartProps, 'style'> & { clock: Clock; kind: Enter; at: number; turn?: number }) {
  const style = useEnter(clock, kind, at, turn);
  return <Part {...part} style={style} />;
});

/**
 * A window on what is inside it, with one edge that travels: `open` runs from
 * 0 (nothing shows) to 1 (all of it). What grows is the view, not the thing:
 * two transforms that cancel out, so nothing is laid out again. For knitting
 * that is knitted on, a pile that builds, a row that is uncovered.
 */
export function Unroll({ box, open, grow = 'down', children }: { box: Box; open: SharedValue<number>; grow?: 'down' | 'up' | 'right' | 'left'; children: ReactNode }) {
  const { u } = useOrigin();
  const [, , w, h] = box;
  const across = grow === 'right' || grow === 'left';
  const way = grow === 'down' || grow === 'right' ? -1 : 1;
  const far = (across ? w : h) * u;
  const outer = useAnimatedStyle(() => {
    const shut = (1 - open.value) * far * way;
    return { transform: across ? [{ translateX: shut }] : [{ translateY: shut }] };
  });
  const inner = useAnimatedStyle(() => {
    const shut = -(1 - open.value) * far * way;
    return { transform: across ? [{ translateX: shut }] : [{ translateY: shut }] };
  });
  return (
    <Part box={box} clip style={outer}>
      <Part box={box} style={inner}>
        {children}
      </Part>
    </Part>
  );
}

/** What a poked thing does. They are the prototype's. */
const POKE = { wob: 800, swing: 1100, hop: 600 } as const;
export type PokeKind = keyof typeof POKE;

function poking(kind: PokeKind, k: number, u: number) {
  'worklet';
  if (kind === 'wob') return [{ translateY: 0 }, { rotate: `${interpolate(k, [0, 0.18, 0.4, 0.62, 0.82, 1], [0, -4.2, 3, -1.8, 0.8, 0])}deg` }];
  if (kind === 'swing') return [{ translateY: 0 }, { rotate: `${interpolate(k, [0, 0.16, 0.38, 0.6, 0.8, 1], [0, 7, -5, 3, -1.4, 0])}deg` }];
  return [
    { translateY: interpolate(k, [0, 0.3, 0.55, 0.72, 1], [0, -22, 0, -6, 0]) * u },
    { rotate: `${interpolate(k, [0, 0.3, 0.55, 0.72, 1], [0, -7, 2, -1, 0])}deg` },
  ];
}

/**
 * The one small answer to a touch. `style` goes on the part that moves
 * (pivot at the top for a swing, at the bottom for a wobble or a hop) and
 * `poke` is called by a `Poke`. With motion turned down nothing moves; the
 * touch is still felt.
 */
export function usePoke(kind: PokeKind) {
  const { u } = useOrigin();
  const reduced = useReducedMotion();
  const poked = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: poking(kind, poked.value, u) }));
  const poke = useCallback(() => {
    haptic.tap();
    if (reduced) return;
    poked.set(0);
    poked.set(withTiming(1, { duration: POKE[kind], easing: Easing.out(Easing.quad) }));
  }, [kind, poked, reduced]);
  return { style, poke, poked };
}

/** The most of an object that answers a finger, each way, in points on the screen. */
const POKE_MOST = 132;
/** How long after a poke the object lets the next tap through. */
const POKE_REST = 1600;

/**
 * The place a finger pokes. A tap inside `box` is this card's own and does not
 * turn to the next one; a hold or a pull that starts here still does what it
 * does everywhere.
 *
 * Someone tapping through the story must never feel that a tap did nothing. So
 * however large the object, only the middle of it answers, and once it has
 * answered it steps aside for a moment: the next tap turns the page.
 */
export function Poke({ box, onPoke }: { box: Box; onPoke: () => void }) {
  const [resting, setResting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const poked = useCallback(() => {
    onPoke();
    setResting(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setResting(false), POKE_REST);
  }, [onPoke]);
  const tap = useTapGesture({ runOnJS: true, maxDuration: 220, maxDistance: 10, onActivate: poked });
  const whole = useBox(box);
  const width = Math.min(POKE_MOST, whole.width);
  const height = Math.min(POKE_MOST, whole.height);
  const middle = { ...whole, left: whole.left + (whole.width - width) / 2, top: whole.top + (whole.height - height) / 2, width, height };
  return (
    <GestureDetector gesture={tap}>
      <Animated.View style={middle} collapsable={false} pointerEvents={resting ? 'none' : 'auto'} />
    </GestureDetector>
  );
}

function useBox([x, y, w, h]: Box) {
  const from = useOrigin();
  return { position: 'absolute' as const, left: (x - from.x) * from.u, top: (y - from.y) * from.u, width: w * from.u, height: h * from.u };
}
