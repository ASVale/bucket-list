import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemId, Wording } from '@/core';

import { haptic } from '../shared/haptics';
import { Biro, Hand, Strike, Struck, type StrikeLook } from './Ink';
import type { PadLayout } from './layout';
import type { PageLine } from './page';
import { colour } from './palette';

/**
 * A finger may scroll the page from here. On the web the detector's own `touchAction` is lost
 * whenever the gesture is set again (Gesture Handler 3), and with it all scrolling from a row.
 */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

type ItemLine = Extract<PageLine, { kind: 'item' }>;

/** How far a swipe must go to count: about a word. */
const ENOUGH = 54;
const strikeMs = (width: number) => 150 + Math.min(150, width * 0.7);
const scratch = () => haptic.step();
const enough = () => haptic.tap();

export interface ItemRowProps {
  line: ItemLine;
  layout: PadLayout;
  wording: Wording;
  look: StrikeLook;
  /** Name of the other person, if they struck it. */
  by?: string;
  /** Strike it: `after` is how long the line still takes to draw. */
  onStrike: (id: ItemId, look: StrikeLook, after: number) => void;
  onUnstrike: (id: ItemId, after: number) => void;
  onOpen: (id: ItemId) => void;
}

/**
 * One thing to get. Tap anywhere on the line and the biro crosses it out, or
 * swipe along it and the ink follows the thumb. Once struck, a tap takes the
 * line back out again.
 */
export const ItemRow = memo(function ItemRow(props: ItemRowProps) {
  const { line, layout, wording, look, by, onStrike, onUnstrike, onOpen } = props;
  const { item, size, rows, widths, notes } = line;
  const { pen, text, pad } = layout;
  const done = item.status === 'done';
  const still = useReducedMotion();

  // Through the name and not the amount, which is wanted again when the bags are unpacked.
  const longest = Math.max(...widths);
  const shown = useSharedValue(done ? 1 : 0);
  const penOut = useSharedValue(0);
  const way = useSharedValue<number>(look.way);
  const lean = useSharedValue(look.lean);
  const swiping = useRef(false);
  /** Touched, or struck by somebody else while it was on show: only then are the pen and a line that moves worth having. */
  const [inked, setInked] = useState(false);
  const [was, setWas] = useState(done);
  if (was !== done) {
    setWas(done);
    setInked(true);
  }
  const swiped = useRef(0);
  const busyUntil = useRef(0);

  const finish = useCallback(
    (duration: number) => {
      'worklet';
      if (!still) penOut.set(withDelay(duration, withTiming(0, { duration: 160 })));
    },
    [penOut, still],
  );

  const draw = useCallback(() => {
    const duration = still ? 0 : strikeMs(longest);
    busyUntil.current = Date.now() + duration + 220;
    way.set(1);
    lean.set(look.lean);
    if (still) shown.set(1);
    else {
      penOut.set(1);
      shown.set(0);
      shown.set(withTiming(1, { duration, easing: Easing.bezier(0.35, 0.1, 0.45, 1) }));
      finish(duration);
    }
    haptic.tap();
    onStrike(item.id, { ...look, way: 1 }, duration);
  }, [finish, item.id, lean, longest, look, onStrike, penOut, shown, still, way]);

  // Struck by the other person, or on the other side of the page.
  useEffect(() => {
    if (done && shown.value < 1 && Date.now() > busyUntil.current) {
      shown.set(withTiming(1, { duration: still ? 0 : 320 }));
    } else if (!done && Date.now() > busyUntil.current) {
      shown.set(withTiming(0, { duration: still ? 0 : 160 }));
    }
  }, [done, shown, still]);

  const commit = useCallback(
    (direction: number, degrees: number, after: number) => {
      busyUntil.current = Date.now() + after + 220;
      onStrike(item.id, { seed: look.seed, way: direction > 0 ? 1 : -1, lean: degrees }, after);
    },
    [item.id, look.seed, onStrike],
  );
  const markSwipe = useCallback((now: boolean) => {
    swiping.current = now;
    swiped.current = Date.now();
  }, []);

  const notch = useSharedValue(0);
  const past = useSharedValue(false);
  const headed = useSharedValue(false);
  const pan = usePanGesture({
    enabled: !done,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    activeOffsetX: [-10, 10],
    failOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      // Travel is counted from here, so there is no telling left from right yet.
      headed.set(false);
      notch.set(0);
      past.set(false);
      penOut.set(withTiming(1, { duration: 70 }));
      scheduleOnRN(markSwipe, true);
    },
    onUpdate: (event) => {
      'worklet';
      if (!headed.value) {
        if (event.translationX === 0) return;
        headed.set(true);
        way.set(event.translationX > 0 ? 1 : -1);
      }
      const reach = way.value > 0 ? event.x - text : text + longest - event.x;
      // Even from the middle of a word the line has begun: it never lags the thumb.
      const travelled = Math.max(0, event.translationX * way.value);
      const at = Math.min(1, Math.max(0.02, Math.max(travelled, Math.min(reach, travelled * 2.2)) / longest));
      shown.set(at);
      lean.set(Math.max(-2.5, Math.min(2.5, (event.translationY / Math.max(60, longest)) * way.value * 14)));
      const crossed = Math.floor((at * longest) / 24);
      if (crossed !== notch.value) {
        notch.set(crossed);
        scheduleOnRN(scratch);
      }
      const isPast = travelled >= Math.min(ENOUGH, Math.max(34, longest * 0.7));
      if (isPast !== past.value) {
        past.set(isPast);
        if (isPast) scheduleOnRN(enough);
      }
    },
    onFinalize: () => {
      'worklet';
      if (penOut.value === 0) return;
      scheduleOnRN(markSwipe, false);
      if (past.value) {
        past.set(false);
        const duration = Math.round(130 * (1 - shown.value)) + 20;
        shown.set(withTiming(1, { duration }));
        finish(duration);
        scheduleOnRN(commit, way.value, lean.value, duration);
      } else {
        shown.set(withTiming(0, { duration: 140 }));
        finish(0);
      }
    },
  });

  const press = () => {
    // The end of a swipe is not also a tap, and a double tap is one strike.
    const now = Date.now();
    if (swiping.current || now - swiped.current < 260 || now < busyUntil.current) return;
    if (!done) {
      draw();
      return;
    }
    const after = still ? 0 : 150;
    busyUntil.current = now + after + 220;
    shown.set(withTiming(0, { duration: after }));
    haptic.tap();
    onUnstrike(item.id, after);
  };

  const lettering = useAnimatedStyle(() => ({ opacity: 1 - shown.value * 0.36 }));

  const tone = line.pencilled ? colour.pencil : colour.ink;
  const detail = notes.map((note) => note.text).join(', ');
  const status = done ? `${wording.done}${by ? ` by ${by}` : ''}` : wording.todo;

  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={done}
        accessibilityLabel={`${item.title}${detail ? `, ${detail}` : ''}. ${status}`}
        accessibilityHint={done ? 'Takes the line back out' : 'Strikes it off'}
        accessibilityActions={[{ name: 'activate' }, { name: 'details', label: 'Open details' }]}
        onAccessibilityAction={({ nativeEvent }) =>
          nativeEvent.actionName === 'details' ? onOpen(item.id) : press()
        }
        onPressIn={() => setInked(true)}
        onPress={press}
        onLongPress={() => {
          if (swiping.current || Date.now() - swiped.current < 600) return;
          swiped.current = Date.now();
          haptic.thud();
          onOpen(item.id);
        }}
        delayLongPress={420}
        style={{ width: pad.w, height: line.h }}>
        <Animated.View style={[StyleSheet.absoluteFill, lettering]}>
          {rows.map((words, row) => (
            <Hand
              key={row}
              size={size}
              tone={tone}
              numberOfLines={1}
              style={[styles.words, { left: text, top: row * pen.line + 3, lineHeight: pen.line, width: pen.width + 14 }]}>
              {words}
            </Hand>
          ))}
          {notes.map((note) => (
            <View key={note.kind} style={[styles.words, { left: text + note.x, top: note.row * pen.line + 5 }]}>
              {note.kind === 'missed' ? (
                <View style={[styles.marker, { width: note.width, top: pen.line * 0.26, height: pen.line * 0.5 }]} />
              ) : null}
              <Hand
                size={pen.small}
                weight={note.kind === 'missed' ? 'bold' : 'semibold'}
                tone={note.kind === 'missed' ? colour.ink : line.pencilled ? colour.pencil : colour.note}
                numberOfLines={1}
                style={{ lineHeight: pen.line, paddingLeft: note.kind === 'missed' ? 5 : 0, width: note.width + 12 }}>
                {note.text}
              </Hand>
            </View>
          ))}
        </Animated.View>
        {widths.map((width, row) => (
          inked ? <Strike
            key={row}
            width={width}
            look={row === 0 ? look : { ...look, seed: look.seed + row * 101 }}
            twice={done && by !== undefined}
            x={text}
            y={row * pen.line + pen.line * 0.64}
            shown={shown}
            way={way}
            lean={lean}
          /> : done ? <Struck
            key={row}
            width={width}
            look={row === 0 ? look : { ...look, seed: look.seed + row * 101 }}
            twice={by !== undefined}
            x={text}
            y={row * pen.line + pen.line * 0.64}
          /> : null
        ))}
        {inked ? <Pen out={penOut} shown={shown} way={way} left={text} width={longest} line={pen.line} /> : null}
      </Pressable>
    </GestureDetector>
  );
});

/** The biro, wherever along the line it has got to. */
function Pen({ out, shown, way, left, width, line }: { out: SharedValue<number>; shown: SharedValue<number>; way: SharedValue<number>; left: number; width: number; line: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: out.value,
    transform: [
      { translateX: left + (way.value > 0 ? shown.value : 1 - shown.value) * width + (1 - out.value) * 10 },
      { translateY: line * 0.62 + Math.sin(shown.value * 16) * 1.6 + (1 - out.value) * 8 },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.pen, style]}>
      <Biro />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  words: { position: 'absolute' },
  marker: {
    position: 'absolute',
    left: 0,
    backgroundColor: colour.marker,
    borderRadius: 3,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 7,
    transform: [{ rotate: '-1.2deg' }, { skewX: '-12deg' }],
  },
  pen: { position: 'absolute', left: 0, top: 0 },
});
