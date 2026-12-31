/**
 * The stage a year is told on: one thing at a time, filling the screen.
 *
 * Tap the right of the screen to go on and the left to go back; hold to stop
 * the clock and look; pull down to leave. With a screen reader on, or motion
 * turned down, nothing moves on by itself and there are buttons for every one
 * of those. What each card is, and what the marks along the top look like,
 * belongs to whoever uses this: it only keeps the place and the time.
 */
import { StatusBar } from 'expo-status-bar';
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewProps, type ViewStyle } from 'react-native';
import { GestureDetector, useLongPressGesture, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';
import { announce } from '@/ui/a11y/announce';
import { font } from '@/theme/fonts';

/**
 * The Back and Next buttons, by what is behind them at the foot of a card: a
 * dark bench under a pale wall wants pale buttons, whatever colour the cross at
 * the top is. The ground is a thin wash inside the button that takes a middling
 * wall far enough from the lettering (4.5 to 1 at least) and is hardly seen on
 * the others.
 */
export const FEET = {
  dark: { ink: '#F4ECD8', ground: 'rgba(16, 13, 10, 0.36)' },
  light: { ink: '#2B2416', ground: 'rgba(255, 250, 236, 0.36)' },
} as const;
export type Foot = keyof typeof FEET;

export interface StoryCard {
  id: string;
  /** Read out when the card arrives: the whole of what it says. */
  spoken: string;
  /** How long it stays before the next. 0 waits for a tap. */
  seconds?: number;
  /** The colour of the marks and the cross over the top of this card. */
  ink?: string;
  /** What its foot is like, where Back and Next go. */
  foot: Foot;
}

/** What a card is told about where it is. */
export interface CardPlace {
  index: number;
  /** It is the one on show. A card comes in when this turns true. */
  active: boolean;
  width: number;
  height: number;
  insets: EdgeInsets;
  /** Travel and spin are swapped for a fade. */
  reduced: boolean;
  /** A finger is holding the clock: a card may show more while it is looked at. */
  held: boolean;
  /** The Back and Next buttons are showing along the bottom (`STEPS_ROOM` points of it): keep words clear of them. */
  buttons: boolean;
  /**
   * The index of the card in front, the moment a turn is made: a frame or
   * more ahead of `active`, which follows once React has heard. Whatever must
   * start with the turn itself (a card's arrival) hangs on this. Not there
   * when a card is shown by something other than the stage.
   */
  front?: SharedValue<number>;
}

/** How much of the bottom of the place the Back and Next buttons take, above the bottom inset. */
export const STEPS_ROOM = 64;

export interface MarksProps {
  count: number;
  index: number;
  /** 0 to 1 through the card on show. */
  progress: SharedValue<number>;
  ink: string;
  width: number;
  /** The card in front the moment a turn is made, ahead of `index`: marks that follow this turn with the card itself. */
  front?: SharedValue<number>;
}

/** Something hung from the marks and over every card, for as long as the story is up. It takes no touches. */
export interface Hung {
  /** How much lower the cards begin, to be clear of it. */
  room: number;
  /** Drawn in the marks' own width, from the middle of them down. */
  Mark(props: Pick<MarksProps, 'count' | 'width'>): ReactNode;
}

export interface StoryProps<Card extends StoryCard> {
  cards: readonly Card[];
  /**
   * The card itself. It is asked for the card on show and for the ones either
   * side of it, which wait behind it already drawn: so it must fill the place
   * with something opaque, and must come on by `place.active` turning true,
   * not by being made.
   */
  render(card: Card, place: CardPlace): ReactNode;
  /**
   * Buttons that belong to a card and must take a press themselves. They are
   * drawn over the stage and outside its gestures, so a press on one is only
   * that; anywhere this layer has nothing, a touch falls through to the stage
   * (give its root `pointerEvents="box-none"`). Asked for the same cards as
   * `render`, and kept behind the stage until its card is on show.
   */
  renderOver?(card: Card, place: CardPlace): ReactNode;
  /** The marks along the top, in whatever dress suits. */
  Marks?: (props: MarksProps) => ReactNode;
  hung?: Hung;
  onLeave(): void;
  /** Called as each card comes on show. */
  onCard?(card: Card, index: number): void;
  start?: number;
  /** What is behind the cards as one is pulled away. */
  backdrop?: string;
}

const DEFAULT_SECONDS = 8;
const LEAVE_AFTER = 110;
const LEAVE_SPEED = 900;
const HOLD_MS = 220;
/**
 * How long after a turn the cards kept ready are changed for the new
 * neighbours. Making a card is the costly part, so it is kept out of the turn
 * and out of the start of the arrival that follows it.
 */
const READY_AFTER = 700;
/** Someone tapping on again within this time is flicking through: the next card is then made at once, before they reach it. */
const HURRIED = 1200;
/** How far in from either side a tap always turns the page, whatever on the card would answer a finger there: it is where thumbs tap. */
const EDGE = 48;
const READY_SOON = 50;
const WEB = Platform.OS === 'web';
/** How many cards on are kept ready. A browser is quick to turn and slow to make one, so there a quick second tap finds its card too. */
const AHEAD = WEB ? 2 : 1;
/**
 * And in a browser the rest of the story is made as well, out of sight and not
 * painted, while nothing else is going on: once the opening card has been up a
 * moment, or a card has finished arriving. Whoever taps quickly from there on
 * is never waiting for a card to be made. (A phone's memory is not spent so.)
 */
const REST_AFTER = 3200;
const REST_AT_START = 1500;
const REST_APART = 60;
/**
 * In a browser the time a card has left is moved on this often, and not in
 * every frame. A page that draws all the time is always a frame behind itself:
 * the turn's own frame waits for the one before it to be shown. Between two of
 * these steps (each less than a point round the ring) nothing is drawn, and a
 * tap is answered at once.
 */
const TICK = 125;

export function Story<Card extends StoryCard>({ cards, render, renderOver, Marks = PlainMarks, hung, onLeave, onCard, start = 0, backdrop = '#14110E' }: StoryProps<Card>) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = hung?.room ?? 0;
  const clear = useMemo(() => (room ? { ...insets, top: insets.top + room } : insets), [insets, room]);
  const reduced = useReducedMotion();
  const reader = useScreenReader();
  const last = cards.length - 1;
  const [index, setIndex] = useState(() => Math.max(0, Math.min(last, start)));
  // The card whose neighbours are kept drawn, and the cards that are kept made. They follow `index` a little later.
  const [around, setAround] = useState(index);
  const [kept, setKept] = useState(() => [index - 1, index, index + 1].filter((at) => at >= 0 && at <= last));
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [pulling, setPulling] = useState(false);
  const progress = useSharedValue(0);
  const pull = useSharedValue(0);
  // Which card is in front. The picture hangs on this and not on `index`: a turn changes it at once, on the
  // thread the finger is felt on, and React (the marks, the labels, which cards are kept ready) follows after.
  const front = useSharedValue(index);
  const want = useRef(index);
  const card = cards[index];
  const ink = card?.ink ?? '#1B1B1B';
  const seconds = card?.seconds ?? DEFAULT_SECONDS;
  // The last card is where the picture is saved from: it waits.
  const timed = !reduced && !reader && seconds > 0 && index < last;
  const running = timed && !held && !stopped && !pulling;

  const go = useCallback(
    (to: number, byHand = true) => {
      const next = Math.max(0, Math.min(last, to));
      if (next === want.current) return;
      want.current = next;
      if (byHand) haptic.step();
      front.set(next);
      // The new card's time starts from nothing, at once; it is set running when React has caught up.
      cancelAnimation(progress);
      progress.set(0);
      // Not urgent: the card has already turned. React hears once the frame that carries the turn has been
      // drawn, and then as a transition, worked through between the frames of the arrival and not in place of one.
      requestAnimationFrame(() => startTransition(() => setIndex(next)));
    },
    [front, last, progress],
  );
  const inks = useMemo(() => cards.map((each) => each.ink ?? '#1B1B1B'), [cards]);
  const step = useCallback((by: number, byHand = true) => go(want.current + by, byHand), [go]);
  const forward = useCallback(() => step(1, false), [step]);

  // A new card starts its clock from nothing.
  const shown = useRef(-1);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    cancelAnimation(progress);
    progress.set(0);
    if (card) {
      onCard?.(card, index);
      announce(card.spoken);
    }
  }, [card, index, onCard, progress]);

  useEffect(() => {
    if (!timed) {
      cancelAnimation(progress);
      progress.set(1);
      return;
    }
    if (!running) {
      cancelAnimation(progress);
      return;
    }
    if (WEB) {
      let then = Date.now();
      const timer = setInterval(() => {
        const now = Date.now();
        // Time only passes while the page can be seen, and never in a leap.
        const took = document.hidden ? 0 : Math.min(now - then, TICK * 8);
        then = now;
        // Turned already, and React has not caught up: this is the last card's time and not the new one's.
        if (took === 0 || front.get() !== index) return;
        const gone = Math.min(1, progress.get() + took / (seconds * 1000));
        progress.set(gone);
        if (gone === 1) forward();
      }, TICK);
      return () => clearInterval(timer);
    }
    const left = Math.max(0, 1 - progress.get());
    progress.set(
      withTiming(1, { duration: left * seconds * 1000, easing: Easing.linear }, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(forward);
      }),
    );
    return () => cancelAnimation(progress);
  }, [forward, front, index, progress, running, seconds, timed]);

  // A turn only swaps which of the ready cards is in front. What is then missing is made
  // afterwards, a card at a time, as work that a second tap may interrupt.
  const turned = useRef({ index, at: 0, hurried: false });
  useEffect(() => {
    const now = Date.now();
    const { current: turn } = turned;
    if (turn.index !== index || turn.at === 0) turned.current = { index, at: now, hurried: turn.at > 0 && now - turn.at < HURRIED };
    const wanted = [index, index + 1, index - 1, index + AHEAD].filter((at) => at >= 0 && at <= last);
    const missing = wanted.find((at) => !kept.includes(at));
    const rest = WEB && missing === undefined && around === index ? cards.findIndex((_, at) => at > index && !kept.includes(at)) : -1;
    const make = missing ?? (rest < 0 ? undefined : rest);
    const spare = !WEB && kept.some((at) => !wanted.includes(at));
    if (around === index && make === undefined && !spare) return;
    const wait =
      rest < 0
        ? turned.current.hurried ? READY_SOON : READY_AFTER
        : Math.max(REST_APART, turned.current.at + (index === 0 ? REST_AT_START : REST_AFTER) - now);
    const timer = setTimeout(
      () =>
        startTransition(() => {
          setAround(index);
          if (make !== undefined || spare) setKept((was) => [...(WEB ? was : was.filter((at) => wanted.includes(at))), ...(make === undefined ? [] : [make])]);
        }),
      wait,
    );
    return () => clearTimeout(timer);
  }, [around, kept, index, last, cards]);

  const leave = useCallback(() => {
    haptic.tap();
    onLeave();
  }, [onLeave]);

  const tap = useTapGesture({
    maxDuration: HOLD_MS,
    maxDistance: 10,
    onActivate: ({ x }) => {
      'worklet';
      // The turn itself, here and now; the rest of what a turn means is told to React afterwards.
      const to = Math.max(0, Math.min(last, front.get() + (x < width * 0.3 ? -1 : 1)));
      if (to !== front.get()) {
        front.set(to);
        progress.set(0);
      }
      scheduleOnRN(go, to);
    },
  });
  // A tap ends these two as well, without their ever having begun: they say nothing to React unless they did,
  // so that a turn is not held up by a render that would change nothing.
  const holding = useRef(false);
  const hold = useLongPressGesture({
    runOnJS: true,
    minDuration: HOLD_MS,
    maxDistance: 12,
    onActivate: () => {
      haptic.tap();
      holding.current = true;
      setHeld(true);
    },
    onFinalize: () => {
      if (!holding.current) return;
      holding.current = false;
      setHeld(false);
    },
  });
  const pulled = useSharedValue(false);
  const pan = usePanGesture({
    activeOffsetY: 14,
    failOffsetX: [-28, 28],
    onActivate: () => {
      'worklet';
      pulled.set(true);
      scheduleOnRN(setPulling, true);
    },
    onUpdate: ({ translationY }) => {
      'worklet';
      pull.set(Math.max(0, translationY));
    },
    onDeactivate: ({ translationY, velocityY }) => {
      'worklet';
      if (translationY > LEAVE_AFTER || velocityY > LEAVE_SPEED) {
        pull.set(withTiming(height, { duration: reduced ? 0 : 220, easing: Easing.in(Easing.quad) }, () => {
          'worklet';
          scheduleOnRN(leave);
        }));
      } else {
        pull.set(reduced ? 0 : withSpring(0, { damping: 18, stiffness: 200 }));
      }
    },
    onFinalize: () => {
      'worklet';
      if (!pulled.get()) return;
      pulled.set(false);
      scheduleOnRN(setPulling, false);
    },
  });
  const gesture = useSimultaneousGestures(pan, hold, tap);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === 'Escape') leave();
      else if (event.key === ' ' && timed) {
        event.preventDefault();
        setStopped((now) => !now);
      }
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [step, leave, timed]);

  const away = useAnimatedStyle(() => ({
    transform: [{ translateY: pull.value }, { scale: interpolate(pull.value, [0, height], [1, 0.86], 'clamp') }],
    borderRadius: interpolate(pull.value, [0, 60], [0, 28], 'clamp'),
  }));
  const chrome = useAnimatedStyle(() => ({ opacity: withTiming(held ? 0 : 1, { duration: 160 }) }), [held]);

  if (!card) return <View style={[styles.fill, { backgroundColor: backdrop }]} />;
  const place = (at: number): CardPlace => ({ index: at, active: at === index, width, height, insets: clear, reduced, held: held && at === index, buttons: reader || reduced, front });
  // The ones either side wait made and drawn, so that turning to one has nothing to make or paint. The rest are only made.
  const drawn = (at: number) => at === index || (at >= around - 1 && at <= around + AHEAD);
  const mounted = [...new Set([...kept, index])].filter((at) => at <= last).sort((a, b) => a - b);
  const top = insets.top + (Platform.OS === 'web' ? 10 : 4);
  const marksWidth = Math.max(0, width - insets.left - insets.right - 24 - 44 - 40);

  return (
    <View style={[styles.fill, { backgroundColor: backdrop }]}>
      <StatusBar style="auto" hidden />
      <Animated.View style={[styles.fill, styles.clip, away]}>
        {/* Each card's own buttons: behind the stage until their card is on show, then over it. */}
        {renderOver
          ? mounted.map((at) => (
              <Layer
                key={cards[at].id}
                at={at}
                front={front}
                away={width}
                drawn={drawn(at)}
                lift={2}
                pointerEvents={at === index ? 'box-none' : 'none'}
                aria-hidden={at !== index}
                accessibilityElementsHidden={at !== index}
                importantForAccessibility={at === index ? 'auto' : 'no-hide-descendants'}>
                {renderOver(cards[at], place(at))}
              </Layer>
            ))
          : null}

        {/* The stage: only the cards are inside its gestures, so a button anywhere else is pressed and nothing more. */}
        <GestureDetector gesture={gesture}>
          <View style={[StyleSheet.absoluteFill, styles.stage]} collapsable={false}>
            {mounted.map((at) => (
              <Layer
                key={cards[at].id}
                at={at}
                front={front}
                away={width}
                drawn={drawn(at)}
                lift={1}
                pointerEvents={at === index ? 'auto' : 'none'}
                aria-hidden={at !== index}
                accessibilityElementsHidden={at !== index}
                importantForAccessibility={at === index ? 'auto' : 'no-hide-descendants'}>
                {render(cards[at], place(at))}
              </Layer>
            ))}
            {/* Over the cards and inside the stage's gestures: a tap here goes past anything on the card that can be poked. */}
            <View style={[styles.edge, { left: 0 }]} collapsable={false} />
            <View style={[styles.edge, { right: 0 }]} collapsable={false} />
          </View>
        </GestureDetector>

        {/* Not part of the bar, which is put away while a card is held: this stays. */}
        {hung ? (
          <View style={[styles.hung, { top: top + 22, left: insets.left + 12 + 40 + 2 }]} pointerEvents="none">
            <hung.Mark count={cards.length} width={marksWidth} />
          </View>
        ) : null}

        <Animated.View style={[styles.bar, { top, left: insets.left + 12, right: insets.right + 12 }, chrome]} pointerEvents="box-none">
          {/* The pause button's place is kept when it is not there, so the marks do not shift from card to card. */}
          {timed ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={stopped ? 'Carry on' : 'Pause'}
              onPress={() => {
                haptic.tap();
                setStopped((now) => !now);
              }}
              hitSlop={6}
              style={({ pressed }) => [styles.small, { opacity: pressed ? 0.5 : 1 }]}>
              <Inked inks={inks} front={front} size={16}>
                {(each) => (
                  <Svg width={16} height={16}>
                    <Path d={stopped ? 'M4 2.5L13.5 8L4 13.5Z' : 'M4.5 2.5V13.5M11.5 2.5V13.5'} fill={stopped ? each : 'none'} stroke={each} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                )}
              </Inked>
            </Pressable>
          ) : (
            <View style={styles.small} />
          )}
          <View style={styles.marks} pointerEvents="none" accessible accessibilityRole="progressbar" accessibilityLabel={`${index + 1} of ${cards.length}`}>
            <Marks count={cards.length} index={index} progress={progress} ink={ink} width={marksWidth} front={front} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={leave} hitSlop={4} style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
            <Inked inks={inks} front={front} size={18}>
              {(each) => (
                <Svg width={18} height={18}><Path d="M3 3L15 15M15 3L3 15" fill="none" stroke={each} strokeWidth={2.2} strokeLinecap="round" /></Svg>
              )}
            </Inked>
          </Pressable>
        </Animated.View>

        {/* For anyone not using a finger: the same moves as buttons. Shown when nothing moves on by itself. */}
        <View style={[styles.steps, { bottom: insets.bottom + 12, left: insets.left + 16, right: insets.right + 16 }, !(reader || reduced) && styles.unseen]} pointerEvents={reader || reduced ? 'box-none' : 'none'}>
          <Step label="Back" hidden={index === 0} foot={card.foot} onPress={() => step(-1)} />
          <Step label="Next" hidden={index === last} foot={card.foot} onPress={() => step(1)} />
        </View>
      </Animated.View>
    </View>
  );
}

/** Moved across by `x`, written the long way: a browser gives what is moved in three dimensions a sheet of its own, and keeps its lettering as crisp as before. */
const across = (x: number) => [{ matrix3d: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1] }] as unknown as ViewStyle['transform'];
/**
 * In a browser, a sheet of its own on the graphics card: moving it, or showing
 * it, is then the graphics card's work alone, and nothing on it is painted
 * again. Only for the few small things over the cards that change in the frame
 * of a turn, and only where there is no lettering.
 */
export const OWN_SHEET = Platform.select({ web: { willChange: 'transform, opacity' } as ViewStyle, default: undefined });

/**
 * One card's place on the stage, or its buttons' place over it. Every one of
 * them is always fully drawn: something that cannot be seen at all is not
 * painted until it is turned to. Which is in front follows `front` directly,
 * so a turn costs one changed number and no render.
 *
 * On a phone they lie in one pile and the card in front is put on top. A
 * browser would work out the whole pile again for that, in the very frame that
 * should show the card, so there each lies on the one before it in the order
 * of the story, on a sheet of its own, and those still to come wait beside the
 * stage: a turn slides one sheet on or off, and paints nothing.
 */
function Layer({ at, front, lift, away, drawn, children, ...rest }: { at: number; front: SharedValue<number>; lift: number; away: number; drawn: boolean; children: ReactNode } & Pick<ViewProps, 'pointerEvents' | 'aria-hidden' | 'accessibilityElementsHidden' | 'importantForAccessibility'>) {
  const over = lift > 1;
  // The same two styles every time, so that a turn writes to the one sheet that moves. A hidden card has no sheet yet.
  const [on, off] = useMemo(() => {
    const to = (x: number) => ({ transform: drawn ? across(x) : [{ translateX: x }] });
    return [to(0), to(away)];
  }, [away, drawn]);
  const order = useAnimatedStyle(() => {
    if (!WEB) return { zIndex: front.value === at ? lift : 0 };
    // A card's buttons lie over the stage, so they are there for their own card only.
    return (over ? front.value === at : front.value >= at) ? on : off;
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, WEB && over && styles.over, order]} testID={lift === 1 ? `story-card-${at}` : undefined} {...rest}>
      {/* Hidden, a card is laid out and not painted: nearly ready, at no cost to the one on show. */}
      {WEB ? <View style={[StyleSheet.absoluteFill, !drawn && styles.undrawn]} pointerEvents="box-none">{children}</View> : children}
    </Animated.View>
  );
}

/**
 * Something drawn in the ink of the card in front. There is a copy in each ink
 * the story uses and only one of them shows, chosen by `front`: so the cross
 * is never, even for a frame, the wrong colour for the wall behind it.
 */
function Inked({ inks, front, size, children }: { inks: readonly string[]; front: SharedValue<number>; size: number; children: (ink: string) => ReactNode }) {
  const each = useMemo(() => [...new Set(inks)], [inks]);
  return (
    <View style={{ width: size, height: size }}>
      {each.map((ink) => (
        <InkLayer key={ink} ink={ink} inks={inks} front={front}>
          {children(ink)}
        </InkLayer>
      ))}
    </View>
  );
}

function InkLayer({ ink, inks, front, children }: { ink: string; inks: readonly string[]; front: SharedValue<number>; children: ReactNode }) {
  const seen = useAnimatedStyle(() => ({ opacity: inks[front.value] === ink ? 1 : 0 }));
  return <Animated.View style={[StyleSheet.absoluteFill, OWN_SHEET, seen]}>{children}</Animated.View>;
}

function Step({ label, hidden, foot, onPress }: { label: string; hidden: boolean; foot: Foot; onPress: () => void }) {
  if (hidden) return <View />;
  const { ink, ground } = FEET[foot];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label === 'Back' ? 'The one before' : 'The next one'} onPress={onPress} style={({ pressed }) => [styles.step, { borderColor: ink, backgroundColor: ground, opacity: pressed ? 0.55 : 1 }]}>
      <Text style={[styles.stepText, { color: ink }]} maxFontSizeMultiplier={1.3}>{label}</Text>
    </Pressable>
  );
}

/** Plain marks, for when nothing better has been drawn: one stroke a card, the current one filling. */
export function PlainMarks({ count, index, progress, ink }: MarksProps) {
  return (
    <View style={styles.plain}>
      {Array.from({ length: count }, (_, at) => (
        <View key={at} style={[styles.mark, { backgroundColor: `${ink}33` }]}>
          {at < index ? <View style={[StyleSheet.absoluteFill, { backgroundColor: ink }]} /> : at === index ? <Filling progress={progress} ink={ink} /> : null}
        </View>
      ))}
    </View>
  );
}

function Filling({ progress, ink }: { progress: SharedValue<number>; ink: string }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${(progress.value - 1) * 100}%` }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ink }, style]} />;
}

/**
 * Whether something is reading the screen out. A browser cannot say (asked,
 * it answers yes for everybody, which would stop the clock for everybody), so
 * there it is taken as no, and the buttons stay in the page, unseen, for a
 * keyboard or a reader to find.
 */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let wanted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((enabled) => wanted && setOn(enabled));
    const listening = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      wanted = false;
      listening.remove();
    };
  }, []);
  return on;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  stage: { zIndex: 1 },
  over: { zIndex: 2 },
  edge: { position: 'absolute', top: 0, bottom: 0, width: EDGE, zIndex: 2 },
  undrawn: { visibility: 'hidden' } as ViewStyle,
  bar: { position: 'absolute', zIndex: 5, flexDirection: 'row', alignItems: 'center', gap: 2 },
  hung: { position: 'absolute', zIndex: 4 },
  marks: { flex: 1, minHeight: 28, justifyContent: 'center' },
  small: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  plain: { flexDirection: 'row', gap: 4 },
  mark: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  steps: { position: 'absolute', zIndex: 5, flexDirection: 'row', justifyContent: 'space-between' },
  // There for a keyboard and a screen reader, and out of the way of the picture.
  unseen: { opacity: 0.01 },
  step: { minWidth: 88, minHeight: 44, borderWidth: 1.5, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  stepText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20 },
});
