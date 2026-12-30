import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import type { SlipMetrics } from './metrics';
import { StamperArt, StamperShadow } from './StamperArt';
import { REST_LIFT, type StampPose } from './useStamping';

/** A press shorter than this is a touch, not a stamping. */
const HOLD_MS = 250;

const stepHaptic = () => haptic.step();
const tapHaptic = () => haptic.tap();

export interface StamperProps {
  metrics: SlipMetrics;
  pose: StampPose;
  scrollY: SharedValue<number>;
  /** The line of the book on loan, and how many books wait from there on. */
  nextLine: number;
  waiting: number;
  /** Nothing left to stamp: it is put away. */
  away: boolean;
  /** The date to show on its bands, "29 DEC 26". */
  date: string;
  /** Held over a line (-1 for none). */
  onAim(line: number): void;
  onDrop(line: number): void;
  onGoHome(): void;
  /** Held long enough to mean it. */
  onHold(): void;
  /** Only tapped: it says how it is used, and stamps nothing. */
  onTap(): void;
  onRelease(): void;
  /** It is in the middle of stamping. */
  locked: boolean;
}

/**
 * The date stamp. It rests beside the book on loan and follows it up and down
 * the slip. Hold it a moment, or carry it to any row and let go. A tap only
 * rocks it: one stray touch should not finish a book.
 */
export function Stamper(props: StamperProps) {
  const { metrics: m, pose, scrollY, nextLine, waiting, away: putAway, date } = props;
  const { onAim, onDrop, onGoHome, onHold, onTap, onRelease, locked } = props;
  const { width: w, height: h } = m.stamper;
  const still = useReducedMotion();
  const { rowHeight, listTop, listHeight } = m;

  const restX = m.columns.title + m.columns.returned / 2 + 23 * m.s;
  const line = useSharedValue(nextLine);
  useEffect(() => {
    line.set(nextLine);
  }, [line, nextLine]);

  const place = useDerivedValue(() => {
    // Beside its row while that is in sight; otherwise peeping out of the pocket.
    const wanted = listTop + (line.get() + 1) * rowHeight - scrollY.get() + h * 0.94;
    const restY = Math.max(listTop + h * 1.1, Math.min(listTop + listHeight + (m.tuck ? h * 0.42 : -4), wanted));
    const t = pose.away.get();
    return { x: restX + (pose.x.get() - restX) * t, y: restY + (pose.y.get() - restY) * t };
  });

  // A nod now and then says it can be picked up.
  const nod = useSharedValue(0);
  useEffect(() => {
    if (still || putAway) return;
    const step = { duration: 620, easing: Easing.inOut(Easing.sin) };
    nod.set(withDelay(900, withRepeat(withSequence(withTiming(1, step), withTiming(0, step)), 3)));
  }, [nextLine, nod, putAway, still]);

  const dragging = useSharedValue(false);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const aim = useSharedValue(-1);
  useAnimatedReaction(
    () => {
      if (!dragging.get()) return -1;
      const { x, y } = place.get();
      if (Math.hypot(x - startX.get(), y - startY.get()) < rowHeight * 0.8) return -1;
      if (Math.abs(x - m.columns.title - m.columns.returned / 2) > m.columns.returned * 0.8) return -1;
      if (y < listTop || y > listTop + listHeight + rowHeight * 0.4) return -1;
      const at = Math.floor((y - m.stampSize * 0.62 - listTop + scrollY.get()) / rowHeight);
      return at >= nextLine && at < nextLine + waiting ? at : -1;
    },
    (now, before) => {
      if (now === before) return;
      aim.set(now);
      scheduleOnRN(onAim, now);
      if (now >= 0) scheduleOnRN(stepHaptic);
    },
    [nextLine, waiting, listHeight, onAim, m],
  );

  const drop = (at: number) => {
    if (at >= 0) onDrop(at);
    else onGoHome();
  };
  const pick = () => {
    'worklet';
    const from = place.get();
    startX.set(from.x);
    startY.set(from.y);
    pose.x.set(from.x);
    pose.y.set(from.y);
    pose.away.set(1);
    dragging.set(true);
    pose.lift.set(withTiming(1.1, { duration: 140 }));
    pose.turn.set(withTiming(0, { duration: 180 }));
    scheduleOnRN(tapHaptic);
  };

  const pan = usePanGesture({
    minDistance: 7,
    onActivate: () => {
      'worklet';
      if (!locked) pick();
    },
    onUpdate: (event) => {
      'worklet';
      if (!dragging.get()) return;
      pose.x.set(startX.get() + event.translationX);
      pose.y.set(startY.get() + event.translationY);
    },
    onFinalize: () => {
      'worklet';
      if (!dragging.get()) return;
      const at = aim.get();
      dragging.set(false);
      scheduleOnRN(drop, at);
    },
  });
  const hold = useLongPressGesture({
    minDuration: HOLD_MS,
    maxDistance: 7,
    onBegin: () => {
      'worklet';
      // It comes up into the hand while the finger decides.
      if (!locked && pose.away.get() === 0) pose.lift.set(withTiming(1, { duration: HOLD_MS }));
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(onHold);
    },
    onFinalize: () => {
      'worklet';
      if (!locked && !dragging.get() && pose.away.get() === 0) {
        pose.lift.set(withTiming(REST_LIFT, { duration: 180 }));
      }
      scheduleOnRN(onRelease);
    },
  });
  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      if (!locked) scheduleOnRN(onTap);
    },
  });
  const gesture = useCompetingGestures(pan, hold, tap);

  const body = useAnimatedStyle(() => {
    const { x, y } = place.get();
    const lift = pose.lift.get() + nod.get() * 0.22 * (1 - pose.away.get());
    return {
      transform: [
        { translateX: x - w / 2 },
        { translateY: y - h - lift * 15 * m.s },
        { rotate: `${pose.turn.get()}deg` },
        { scaleX: 1 + lift * 0.055 + pose.squash.get() * 0.02 },
        { scaleY: 1 + lift * 0.055 - pose.squash.get() * 0.045 },
      ],
    };
  });
  // The light is top left: the higher it hangs, the further off and softer.
  const shadow = useAnimatedStyle(() => {
    const { x, y } = place.get();
    const lift = pose.lift.get() + nod.get() * 0.22 * (1 - pose.away.get());
    return {
      opacity: 0.56 - Math.min(1.4, lift) * 0.2,
      transform: [
        { translateX: x - w / 2 + (2 + lift * 9) * m.s },
        { translateY: y - h + (1 + lift * 6) * m.s },
        { rotate: `${pose.turn.get() + 4 * lift}deg` },
        { scale: 1 + lift * 0.05 },
      ],
    };
  });

  return (
    <View
      pointerEvents={putAway ? 'none' : 'box-none'}
      // The row on loan has the button that screen readers use.
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { opacity: putAway ? 0 : 1 }]}>
      <Animated.View pointerEvents="none" style={[styles.stamper, { width: w, height: h }, shadow]}>
        <StamperShadow width={w} height={h} />
      </Animated.View>
      <GestureDetector gesture={gesture}>
        <Animated.View testID="stamper" style={[styles.stamper, { width: w, height: h }, body]}>
          <StamperArt width={w} height={h} date={date} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  stamper: { position: 'absolute', left: 0, top: 0, transformOrigin: '50% 100%' },
});
