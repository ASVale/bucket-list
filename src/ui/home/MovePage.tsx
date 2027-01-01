import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View, type ViewInstance } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type AnimatedRef,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Collection } from '@/core';
import { PLAIN } from '@/ui/a11y/textScale';

import { DISMISS_ON_DRAG } from '../keyboard';
import type { Carry } from './grips';
import { HEADING } from './look';
import { nearBy, type Ids, type Lay, type Place } from './places';
import type { Group } from './sections';
import { GLIDE, useCarry } from './useCarry';

/** How much of the page is drawn either side of what can be seen, in screens: little to begin with, and the rest as soon as that is up. */
const AHEAD = [0.1, 1, 3] as const;
const MORE_MS = 50;

export type DrawList = (collection: Collection, carry: Carry, onStep: (by: -1 | 1) => void) => ReactNode;

/**
 * A page of lists that can be picked up and put down somewhere else. Each is at a place
 * worked out for it, and not in a row or a column, so that moving one draws nothing
 * again: it and the others go to their new places, and stay the same views.
 */
export function MovePage({ groups, lay, measured, draw, larger, width, margin, top, foot, scroller, footer, arrived, onLifted }: {
  groups: readonly Group[];
  /** The shape of the page. A new one only when that changes. */
  lay: Lay;
  /** How tall each list is can only be told by drawing it. */
  measured: boolean;
  draw: DrawList;
  /** How much larger one is in the hand. */
  larger: number;
  width: number;
  margin: number;
  top: number;
  foot: number;
  scroller: AnimatedRef<Animated.ScrollView>;
  footer: ReactNode;
  /** One that has only just come, to be scrolled to. */
  arrived?: string;
  /** Whether anything has gone up under the header. */
  onLifted: (lifted: boolean) => void;
}) {
  const window = useWindowDimensions().height;
  const [seen, setSeen] = useState<number | null>(null);
  const view = seen ?? window;
  const page = useRef<ViewInstance>(null);
  const whole = useRef(0);
  const scroll = useSharedValue(0);

  // ---- where everything is ----

  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
  const onTall = useCallback((id: string, height: number) => {
    if (height > 0) setHeights((was) => (Math.abs((was[id] ?? 0) - height) < 1 ? was : { ...was, [id]: height }));
  }, []);
  const tall = useCallback((id: string, otherwise: number) => heights[id] ?? otherwise, [heights]);
  const order = useMemo<Ids[]>(() => groups.map(({ id, title, lists }) => ({ id, titled: title !== null, ids: lists.map((list) => list.id) })), [groups]);
  const { carry, step, shown, held, x, y, up, gliding } = useCarry({
    groups: order, lay, tall, scroller, page, scroll, view, height: whole, sides: Math.min(margin, 14),
  });
  const laid = useMemo(() => lay(shown, tall), [lay, shown, tall]);

  // Somewhere down the page, a new list would not be seen to have come.
  useEffect(() => {
    const at = arrived ? laid.lists[arrived] : undefined;
    if (at) scroller.current?.scrollTo({ y: Math.max(0, at.y - 90), animated: false });
    // Only when it arrives: after that the page is its reader's to scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrived]);

  // ---- which of it is drawn ----

  const half = view / 2;
  const [screen, setScreen] = useState(0);
  const [ahead, setAhead] = useState(0);
  useEffect(() => {
    if (ahead === AHEAD.length - 1) return;
    const timer = setTimeout(() => startTransition(() => setAhead(ahead + 1)), MORE_MS);
    return () => clearTimeout(timer);
  }, [ahead]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: ({ contentOffset }) => {
      scroll.set(contentOffset.y);
    },
  });
  useAnimatedReaction(
    () => Math.round(scroll.get() / half),
    (at, was) => {
      if (at !== was) scheduleOnRN(setScreen, at);
    },
    [half],
  );
  useAnimatedReaction(
    () => scroll.get() > 4,
    (lifted, was) => {
      if (lifted !== (was ?? false)) scheduleOnRN(onLifted, lifted);
    },
    [onLifted],
  );
  const spare = AHEAD[ahead] * view + (screen ? half : 0);
  const near = nearBy(laid.lists, screen * half - spare, screen * half + view + spare);

  return (
    <View
      ref={page}
      style={styles.page}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.height > 0) setSeen(layout.height);
      }}>
      <Animated.ScrollView
        ref={scroller}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode={DISMISS_ON_DRAG}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={measured}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onContentSizeChange={(_, height) => {
          whole.current = height;
        }}
        style={styles.page}
        contentContainerStyle={{ paddingTop: top, paddingBottom: foot, paddingHorizontal: margin }}>
        <View style={[styles.sheet, { height: laid.height }]}>
          {/* In the order they are in, and never in the one being tried: a finger must not lose what it is holding. */}
          {groups.map(({ id, title, lists }) => [
            title === null ? null : (
              <View key={id} style={[styles.head, { top: laid.heads[id], width }]} onLayout={({ nativeEvent: { layout } }) => onTall(id, layout.height)}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={HEADING}>{title}</Text>
              </View>
            ),
            lists.map((collection) => {
              const at = laid.lists[collection.id];
              return near.has(collection.id) || collection.id === held ? (
                <Placed
                  key={collection.id}
                  collection={collection} at={at.x} down={at.y} width={at.width} held={collection.id === held}
                  known={!measured || heights[collection.id] !== undefined} onTall={measured ? onTall : undefined}
                  x={x} y={y} up={up} larger={larger} gliding={gliding} carry={carry} draw={draw} onStep={step}
                />
              ) : null;
            }),
          ])}
        </View>
        {footer}
      </Animated.ScrollView>
    </View>
  );
}

const WEB = Platform.OS === 'web';
/** Under the thing itself and not under a box round it: no two of them are the same shape. */
function shadow(up: number) {
  'worklet';
  if (WEB) return { filter: up > 0 ? `drop-shadow(0px ${16 * up}px ${14 * up}px rgba(50,40,20,${0.48 * up}))` : 'none' };
  return { shadowColor: '#322814', shadowOffset: { width: 0, height: 16 * up }, shadowRadius: 14 * up, shadowOpacity: 0.48 * up };
}

/** One list in its place. In the hand it is wherever that is, and its place waits for it. */
const Placed = memo(function Placed({ collection, at, down, width, held, known, onTall, x, y, up, larger, gliding, carry, draw, onStep }: {
  collection: Collection;
  at: Place['x'];
  down: Place['y'];
  width: number;
  held: boolean;
  /** Whether where it goes is certain. */
  known: boolean;
  onTall?: (id: string, height: number) => void;
  x: SharedValue<number>;
  y: SharedValue<number>;
  up: SharedValue<number>;
  larger: number;
  gliding: RefObject<boolean>;
  carry: Carry;
  draw: DrawList;
  onStep: (id: string, title: string, by: -1 | 1) => void;
}) {
  const { id, title } = collection;
  const box = useRef<ViewInstance>(null);
  const left = useSharedValue(at);
  const top = useSharedValue(down);
  const sure = useSharedValue(known ? 1 : 0);

  // Before it is painted, so that nothing is ever seen where it was only guessed to go.
  useLayoutEffect(() => {
    onTall?.(id, (box.current as { getBoundingClientRect?: () => { height: number } } | null)?.getBoundingClientRect?.().height ?? 0);
  }, [id, onTall]);
  useLayoutEffect(() => {
    const glides = gliding.current && !held;
    left.set(glides ? withTiming(at, GLIDE) : at);
    top.set(glides ? withTiming(down, GLIDE) : down);
    if (known) sure.set(1);
    // Being picked up or let go of moves nothing by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, down, known]);

  const where = useAnimatedStyle(
    () =>
      held
        ? { opacity: 1, transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: 1 + up.get() * larger }], ...shadow(up.get()) }
        : { opacity: sure.get(), transform: [{ translateX: left.get() }, { translateY: top.get() }, { scale: 1 }], ...shadow(0) },
    [held, larger],
  );
  const drawn = useMemo(() => draw(collection, carry, (by) => onStep(id, title, by)), [draw, collection, carry, onStep, id, title]);
  return (
    <Animated.View
      ref={box}
      onLayout={onTall ? ({ nativeEvent: { layout } }) => onTall(id, layout.height) : undefined}
      style={[styles.placed, { width }, held && styles.held, where]}>
      {drawn}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  // Over what comes after it, for what is carried down that far.
  sheet: { zIndex: 1 },
  head: { position: 'absolute', left: 0 },
  placed: { position: 'absolute', left: 0, top: 0 },
  held: { zIndex: 10 },
});
