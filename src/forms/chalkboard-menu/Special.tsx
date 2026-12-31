import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { hasRecipe, type ItemView } from '@/core';
import { LiveView } from '@/ui/a11y/Live';

import { haptic } from '../shared/haptics';
import { paintAhead } from '../shared/sheets';
import { ChalkCanvas, useChalkLine } from './ChalkLine';
import { Chalk, Mark, Swept, Written } from './Drawn';
import { fitLettering, squeezed, vary } from './hand';
import type { BoardLayout } from './layout';
import { bigTickSheet, boxSheet, smearSheet, underlineSheet } from './marks';
import { colour } from './palette';
import { eraserSheet } from './room';

/** What is written in the box. `key` changes exactly when it has to be rewritten. */
export interface Face {
  key: string;
  title: string;
  line: string;
  /** The dish, when it is one: it can then be opened, and perhaps chalked off. */
  item: ItemView | null;
}

const RUB_MS = 380;
/** From the tick being struck to it counting: long enough to be looked at. */
const ADMIRE_MS = 430;
/** A finger may scroll the page from here. On the web the gesture has to say so itself: what the detector says is lost when the gesture is set again. */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

const thud = () => haptic.thud();
const writingMs = (title: string) => Math.min(880, Math.max(380, title.length * 34));

export interface SpecialProps {
  layout: BoardLayout;
  /** Null while the box is being rubbed out or names are being tried. */
  face: Face | null;
  caption: string;
  /** The name being tried just now, and the one before it. */
  trying: { item: ItemView; before: ItemView | null; index: number } | null;
  /** A pick waiting for an answer: underlined twice, and the box has a second row. */
  picked: boolean;
  /** True from the line being drawn until the tick has been counted. */
  struck: boolean;
  onLine: () => void;
  onStruck: () => void;
  onOpen: (item: ItemView) => void;
  onEraser: (inUse: boolean) => void;
  /** Hands the footer a way to draw the line without a finger. */
  footer: (strike: () => void) => ReactNode;
}

/** The special box: chalk it off with a finger, or have it rubbed out and rewritten. */
export function Special(props: SpecialProps) {
  const { layout, face, caption, trying, picked, struck, onLine, onStruck, onOpen, onEraser, footer } = props;
  const { box, scale } = layout;
  const still = useReducedMotion();
  const inner = box.w - 28;

  // ---- what is on the board, and what is being rubbed off it -----------------
  const [stack, setStack] = useState({ run: 0, now: face, old: null as Face | null, up: false, oldRun: 0 });
  const [struckKey, setStruckKey] = useState<string | null>(null);
  if (struck && face && struckKey !== face.key) setStruckKey(face.key);
  if (face?.key !== stack.now?.key) {
    setStack({
      run: stack.run + 1,
      now: face,
      old: stack.now,
      oldRun: stack.now ? stack.run : stack.oldRun,
      up: stack.now !== null && stack.now.key === struckKey,
    });
  }
  const { run, old, oldRun, up } = stack;

  const need = useMemo(() => {
    const widths = face ? fitLettering(face.title, inner, capsOf(layout)).widths : [160];
    return Math.max(96, Math.min(inner * 0.62, Math.max(...widths) * 0.6));
  }, [face, inner, layout]);
  const line = useChalkLine({
    area: { x: 6, y: box.titleY, w: box.w - 12, h: box.titleH },
    need,
    enabled: face?.item?.status === 'todo' && !struck && old === null,
    onCrossed: onLine,
  });
  const { wipe } = line;

  // ---- the eraser ------------------------------------------------------------
  const rub = useSharedValue(0);
  const smear = useSharedValue(0);
  const cleared = useCallback(
    (which: number) => {
      wipe();
      setStack((current) => (current.run === which ? { ...current, old: null } : current));
    },
    [wipe],
  );
  const rubbing = old !== null;
  useEffect(() => {
    if (!rubbing) {
      rub.value = 0;
      return;
    }
    if (still) {
      rub.value = withTiming(1, { duration: 160 }, () => scheduleOnRN(cleared, run));
      return;
    }
    smear.value = 1;
    smear.value = withDelay(RUB_MS + 500, withTiming(0, { duration: 1900 }));
    rub.value = 0;
    rub.value = withTiming(1, { duration: RUB_MS, easing: Easing.inOut(Easing.sin) }, (finished) => {
      if (finished) scheduleOnRN(cleared, run);
    });
  }, [rubbing, run, still, cleared, rub, smear]);
  useEffect(() => onEraser(rubbing), [rubbing, onEraser]);

  // ---- the tick --------------------------------------------------------------
  const tick = useSharedValue(0);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (settle.current && clearTimeout(settle.current)), []);
  const { shed } = line;
  const tickSize = Math.round(104 * scale);
  const tickAt = { x: box.w - tickSize - 14, y: box.titleY + box.titleH / 2 - tickSize * 0.52 };
  const landed = useCallback(() => {
    haptic.thud();
    settle.current = setTimeout(onStruck, ADMIRE_MS);
  }, [onStruck]);
  useEffect(() => {
    if (!struck) return;
    tick.value = 0;
    tick.value = withDelay(
      90,
      withTiming(1, { duration: still ? 1 : 250, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (!finished) return;
        if (!still) shed(tickAt.x + tickSize * 0.95, tickAt.y + 6, 26, 70);
        scheduleOnRN(landed);
      }),
    );
    // Runs once per strike.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [struck]);

  // Chalked beforehand, while nothing is moving; the tick itself goes first once it is struck.
  const calm = !struck && !rubbing && trying === null;
  useEffect(() => (calm ? paintAhead([bigTickSheet(tickSize)]) : undefined), [calm, tickSize]);

  // ---- the box ---------------------------------------------------------------
  const extra = useSharedValue(picked ? box.extra : 0);
  useEffect(() => {
    extra.value = withTiming(picked ? box.extra : 0, { duration: still ? 0 : 260, easing: Easing.out(Easing.cubic) });
  }, [picked, box.extra, extra, still]);
  const height = useAnimatedStyle(() => ({ height: box.h + extra.value }));
  const frame = boxSheet(box.w, box.h + box.extra);

  const layers = [
    old ? { face: old, run: oldRun, leaving: true } : null,
    stack.now ? { face: stack.now, run, leaving: false } : null,
  ].filter((layer) => layer !== null);

  return (
    <Animated.View style={[{ marginLeft: box.x, width: box.w, marginBottom: 6, transform: [{ rotate: '-0.8deg' }] }, height]}>
      {/* One drawing of the taller box, its bottom edge slid up to fit. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: 24, top: -6, left: -6, right: -6, overflow: 'hidden' }]}>
        <Mark sheet={frame} x={6} y={6} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: -6, right: -6, bottom: -6, height: 30, overflow: 'hidden' }}>
        <Mark sheet={frame} x={6} y={24 - frame.h} />
      </View>

      <LiveView says={caption} arrives={false} style={{ position: 'absolute', left: 0, right: 0, top: 7 }}>
        <Animated.View key={caption} entering={FadeIn.duration(220)}>
          <Chalk size={24 * scale} tone={colour.yellow} style={{ textAlign: 'center' }}>
            {caption}
          </Chalk>
        </Animated.View>
      </LiveView>

      <Smear layout={layout} rub={rub} smear={smear} up={up} first={rubbing} />

      {layers.map((layer) => (
        <FaceLayer
          key={layer.run}
          face={layer.face}
          layout={layout}
          leaving={layer.leaving}
          up={up}
          rub={rub}
          // The first thing on the board was there when you walked in.
          wait={layer.run === 0 ? null : rubbing ? RUB_MS + 40 : 0}
          underlined={picked && !layer.leaving}>
          {layer.face.key === struckKey && (struck || layer.leaving) ? (
            <Swept by={tick} sweep="write" w={tickSize} h={tickSize * 0.86} style={{ position: 'absolute', left: tickAt.x, top: tickAt.y, pointerEvents: 'none' }}>
              <Mark sheet={bigTickSheet(tickSize)} first />
            </Swept>
          ) : null}
        </FaceLayer>
      ))}

      {trying ? <Trying key={trying.index} {...trying} layout={layout} /> : null}

      {face?.item ? (
        <DishTarget item={face.item} line={line} layout={layout} onOpen={onOpen} onStrike={line.strikeAcross} />
      ) : null}

      <View style={{ position: 'absolute', left: 12, right: 12, top: box.footY, bottom: 6 }}>
        {footer(line.strikeAcross)}
      </View>

      <Swept by={rub} sweep={up ? 'rub-up' : 'rub'} w={box.w} h={box.h} bleed={100} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}>
        <ChalkCanvas line={line} w={box.w} h={box.h} />
      </Swept>
      {rubbing && !still ? <Eraser rub={rub} up={up} layout={layout} /> : null}
    </Animated.View>
  );
}

const capsOf = ({ box, scale }: BoardLayout) => [56 * scale, box.titleH * 0.47, box.titleH * 0.34];

/** One dish's worth of writing: appears stroke by stroke, goes under the eraser. */
function FaceLayer({ face, layout, leaving, up, rub, wait, underlined, children }: {
  face: Face;
  layout: BoardLayout;
  leaving: boolean;
  up: boolean;
  rub: SharedValue<number>;
  /** Milliseconds before writing starts, or null when it is already written. */
  wait: number | null;
  underlined: boolean;
  children?: ReactNode;
}) {
  const { box, scale, grown } = layout;
  const still = useReducedMotion();
  const inner = box.w - 28;
  const text = useMemo(() => fitLettering(face.title, inner, capsOf(layout)), [face.title, inner, layout]);
  const write = useSharedValue(wait === null || still ? 1 : 0);
  const shown = useSharedValue(still && wait !== null ? 0 : 1);
  const small = useSharedValue(wait === null ? 1 : 0);
  const under = useSharedValue(0);
  const gone = useSharedValue(1);

  const ms = still ? 0 : writingMs(face.title);
  useEffect(() => {
    if (wait === null) return;
    shown.value = withDelay(wait, withTiming(1, { duration: 200 }));
    if (!still) write.value = withDelay(wait, withTiming(1, { duration: ms, easing: Easing.inOut(Easing.quad) }));
    small.value = withDelay(wait + ms, withTiming(1, { duration: 240 }));
    // A face is written once; another dish is another layer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (underlined) {
      gone.value = 1;
      under.value = 0;
      under.value = withDelay(
        (wait ?? 0) + ms + 40,
        withTiming(2, { duration: still ? 1 : 330, easing: Easing.linear }, (finished) => {
          if (finished) scheduleOnRN(thud);
        }),
      );
    } else gone.value = withTiming(0, { duration: 220 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [underlined]);

  const layer = useAnimatedStyle(() => ({ opacity: still && leaving ? 1 - rub.value : shown.value }));
  const facts = useAnimatedStyle(() => ({ opacity: small.value }));
  const lines = useAnimatedStyle(() => ({ opacity: gone.value }));
  const none = useSharedValue(0);
  const width = Math.min(inner, text.widths[text.widths.length - 1] + 26);
  const blockH = text.lines.length * text.size * 0.94;
  const underY = Math.min(box.titleH - 11, (box.titleH + blockH) / 2 - text.size * 0.02);

  return (
    <Swept
      by={leaving && !still ? rub : none}
      sweep={up ? 'rub-up' : 'rub'}
      w={box.w}
      h={box.footY}
      style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}>
      <Animated.View style={[StyleSheet.absoluteFill, layer]}>
        <View style={{ position: 'absolute', left: 14, top: box.titleY }}>
          <Written text={text} w={inner} h={box.titleH} by={write} slant={vary(face.key, 'slant') * 4} pen={wait !== null && !leaving} />
          <Animated.View style={[{ position: 'absolute', left: (inner - width) / 2, top: underY }, lines]}>
            <Under by={under} from={0} w={width} second={false} />
            <Under by={under} from={1} w={width * 0.82} second />
          </Animated.View>
        </View>
        <Animated.View style={[{ position: 'absolute', left: 10, right: 10, top: box.factsY }, facts]}>
          <Chalk size={squeezed(face.line, 21 * scale, box.w - 34, grown)} weight="semibold" tone={colour.dusty} style={{ textAlign: 'center' }} aria-hidden>
            {face.line}
          </Chalk>
        </Animated.View>
      </Animated.View>
      {children}
    </Swept>
  );
}

function Under({ by, from, w, second }: { by: SharedValue<number>; from: number; w: number; second: boolean }) {
  const sheet = underlineSheet(w, second);
  const part = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    part.value = Math.min(1, Math.max(0, by.value - from));
    return { opacity: part.value > 0 ? 1 : 0 };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: second ? w * 0.12 : 0, top: second ? 6 : 0 }, style]}>
      <Swept by={part} sweep="write" w={sheet.w} h={sheet.h}>
        <Mark sheet={sheet} />
      </Swept>
    </Animated.View>
  );
}

const TRIES = [colour.white, colour.pink, colour.white, colour.yellow, colour.dusty];

/** A name scribbled up in a hurry over the ghost of the last one. */
function Trying({ item, before, index, layout }: { item: ItemView; before: ItemView | null; index: number; layout: BoardLayout }) {
  const { box, scale } = layout;
  const inner = box.w - 40;
  const by = useSharedValue(0);
  useEffect(() => {
    by.value = withTiming(1, { duration: 70 + index * 14 });
  }, [by, index]);
  const caps = [46 * scale, box.titleH * 0.42, box.titleH * 0.32];
  const placed = (at: number, id: string) => ({
    position: 'absolute' as const,
    left: 20,
    top: box.titleY + vary(id, 'try-y') * 9,
    transform: [{ translateX: vary(id, 'try-x') * 10 }, { rotate: `${(at % 2 ? 1 : -1) * (2 + Math.abs(vary(id, 'try')) * 3)}deg` }],
  });
  const done = useSharedValue(1);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Mark sheet={smearSheet(box.w - 24, box.titleH + 20)} x={12} y={box.titleY - 8} style={{ transform: [{ scaleX: index % 2 ? -1 : 1 }], opacity: 0.9 }} />
      {before ? (
        <View style={[placed(index - 1, before.id), { opacity: 0.15 }]}>
          <Written text={fitLettering(before.title, inner, caps)} w={inner} h={box.titleH} by={done} />
        </View>
      ) : null}
      <View style={placed(index, item.id)}>
        <Written text={fitLettering(item.title, inner, caps)} w={inner} h={box.titleH} by={by} tone={TRIES[index % TRIES.length]} pen />
      </View>
    </View>
  );
}

/** What the eraser leaves behind it. It fades, but not at once. */
function Smear({ layout, rub, smear, up, first }: { layout: BoardLayout; rub: SharedValue<number>; smear: SharedValue<number>; up: boolean; first: boolean }) {
  const { box } = layout;
  const sheet = smearSheet(box.w - 24, box.titleH + 20);
  const style = useAnimatedStyle(() => ({
    opacity: smear.value * (rub.value > 0 ? Math.min(1, rub.value * 1.6) : 1),
    // Pushed up the board after the dish, or left where it was rubbed.
    transform: [{ translateY: up ? -16 : 0 }, { scaleY: up ? 1.35 : 1 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 12, top: box.titleY - 8 }, style]}>
      <Mark sheet={sheet} first={first} />
    </Animated.View>
  );
}

function Eraser({ rub, up, layout }: { rub: SharedValue<number>; up: boolean; layout: BoardLayout }) {
  const { box, scale } = layout;
  const sheet = eraserSheet();
  const middle = box.titleY + box.titleH / 2 + 4;
  const style = useAnimatedStyle(() => {
    const t = rub.value;
    const swing = Math.sin(t * Math.PI * (up ? 5 : 6));
    const x = up ? box.w / 2 + swing * box.w * 0.3 * (1 - t * 0.6) : -10 + t * (box.w + 20);
    const y = up ? box.footY - t * (box.footY + 44 * scale) : middle + swing * box.titleH * 0.36;
    return {
      opacity: Math.min(1, t * 14, (1 - t) * 10),
      transform: [
        { translateX: x - sheet.w * 0.65 },
        { translateY: y - sheet.h * 0.65 },
        { rotate: `${(up ? 0 : 74) + swing * 13}deg` },
        { scale: 1.3 },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <Mark sheet={sheet} first />
    </Animated.View>
  );
}

/** The dish itself: a tap opens it, a line across chalks it off. */
function DishTarget({ item, line, layout, onOpen, onStrike }: {
  item: ItemView;
  line: ReturnType<typeof useChalkLine>;
  layout: BoardLayout;
  onOpen: (item: ItemView) => void;
  onStrike: () => void;
}) {
  const { box } = layout;
  const tap = useTapGesture({
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    onActivate: () => {
      'worklet';
      scheduleOnRN(onOpen, item);
    },
  });
  const gesture = useExclusiveGestures(line.pan, tap);
  const todo = item.status === 'todo';
  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <Animated.View
        exiting={FadeOut.duration(1)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={hasRecipe(item) ? `${item.title}, has a recipe` : item.title}
        accessibilityHint={todo ? 'Opens its details. Swipe across to chalk it off' : 'Opens its details'}
        accessibilityActions={todo ? [{ name: 'activate' }, { name: 'chalk-off', label: 'Chalk it off' }] : [{ name: 'activate' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'chalk-off') onStrike();
          else onOpen(item);
        }}
        style={{ position: 'absolute', left: 6, right: 6, top: box.titleY, height: box.titleH + box.factsH }}
      />
    </GestureDetector>
  );
}
