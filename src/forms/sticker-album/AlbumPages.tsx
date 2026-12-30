import { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import { Fold } from './Fold';
import { Paper } from './Paper';

const TURN_MS = 620;

export interface AlbumPagesHandle {
  /** Turn to a page, however far away it is, as one turn. */
  turnTo(index: number): void;
}

export interface AlbumPagesProps {
  ref?: Ref<AlbumPagesHandle>;
  count: number;
  width: number;
  height: number;
  current: number;
  onChange(index: number): void;
  /** A finger has started turning the page: any press on a slot is off. */
  onTurnStart(): void;
  /** False while a sticker is in hand, so a drifting thumb cannot turn the page. */
  enabled: boolean;
  /** Only the current page and its neighbours are asked for. */
  renderPage(index: number): ReactNode;
}

/**
 * The album's pages, stacked in place. Swiping folds the top one over from its
 * outer edge, following the finger, and shows the next one underneath.
 *
 * `turn` is the whole state: 2.35 means pages 0 and 1 are turned over and page
 * 2 is 35% of the way.
 */
export function AlbumPages({
  ref,
  count,
  width,
  height,
  current,
  onChange,
  onTurnStart,
  enabled,
  renderPage,
}: AlbumPagesProps) {
  const reduced = useReducedMotion();
  const turn = useSharedValue(current);
  const grabbed = useSharedValue(0);
  const base = useSharedValue(current);
  const lean = useSharedValue(1);
  // A long jump is played as a single turn: the page being left stands in for
  // the target's neighbour until the turn is over.
  const [jump, setJump] = useState<{ from: number; at: number; to: number } | null>(null);

  const settle = useCallback(
    (to: number, duration: number) => {
      turn.set(withTiming(to, { duration, easing: Easing.bezier(0.33, 0, 0.2, 1) }));
    },
    [turn],
  );

  const turnTo = useCallback(
    (target: number) => {
      const to = Math.max(0, Math.min(count - 1, target));
      if (to === current) return;
      lean.set(1);
      if (Math.abs(to - current) > 1) {
        setJump({ from: current, at: to > current ? to - 1 : to + 1, to });
      } else {
        settle(to, TURN_MS);
      }
      onChange(to);
      haptic.tap();
    },
    [count, current, lean, onChange, settle],
  );
  useImperativeHandle(ref, () => ({ turnTo }), [turnTo]);

  useLayoutEffect(() => {
    if (!jump) return;
    turn.set(jump.at);
    turn.set(withTiming(jump.to, { duration: TURN_MS, easing: Easing.bezier(0.33, 0, 0.2, 1) }, () => {
      scheduleOnRN(setJump, null);
    }));
  }, [jump, turn]);

  // Pages disappeared (items removed on the back): stay on one that exists.
  useLayoutEffect(() => {
    if (turn.get() > count - 1) turn.set(Math.max(0, count - 1));
  }, [count, turn]);

  const landed = useCallback(
    (to: number) => {
      if (to !== current) haptic.step();
      onChange(to);
    },
    [current, onChange],
  );

  const last = count - 1;
  const pan = usePanGesture({
    enabled: enabled && count > 1,
    activeOffsetX: [-13, 13],
    failOffsetY: [-22, 22],
    onActivate: (event) => {
      'worklet';
      grabbed.set(turn.get());
      base.set(Math.round(turn.get()));
      lean.set(event.y > height * 0.4 ? 1 : -1);
      scheduleOnRN(onTurnStart);
    },
    onUpdate: (event) => {
      'worklet';
      // Forward, the free edge follows the finger; back, the crease does.
      const dx = event.translationX;
      let to = grabbed.get() - (dx < 0 ? dx / (width * 1.35) : dx / (width * 1.05));
      // The last page lifts a little to show there is nothing under it.
      if (to > last) to = last + Math.min(0.13, (to - last) * 0.3);
      turn.set(Math.max(0, base.get() - 1, Math.min(base.get() + 1, to)));
    },
    onDeactivate: (event) => {
      'worklet';
      const moved = turn.get() - base.get();
      let to = base.get();
      if (moved > 0.24 || (moved > 0.02 && event.velocityX < -450)) to += 1;
      if (moved < -0.24 || (moved < -0.02 && event.velocityX > 450)) to -= 1;
      to = Math.max(0, Math.min(last, to));
      const duration = 180 + 380 * Math.min(1, Math.abs(to - turn.get()));
      turn.set(withTiming(to, { duration, easing: Easing.out(Easing.cubic) }));
      scheduleOnRN(landed, to);
    },
  });

  const shown = useMemo(() => {
    if (jump) return [jump.at, jump.to].sort((a, b) => a - b);
    return [current - 1, current, current + 1].filter((index) => index >= 0 && index < count);
  }, [count, current, jump]);

  return (
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill}>
        {shown.map((at) => {
          const index = jump && at === jump.at ? jump.from : at;
          if (index >= count) return null;
          return (
            <Leaf
              key={index}
              at={at}
              number={index + 1}
              order={count - at}
              turn={turn}
              lean={lean}
              width={width}
              height={height}
              reduced={reduced}
              interactive={at === current}>
              {renderPage(index)}
            </Leaf>
          );
        })}
      </View>
    </GestureDetector>
  );
}

interface LeafProps {
  at: number;
  number: number;
  order: number;
  turn: SharedValue<number>;
  lean: SharedValue<number>;
  width: number;
  height: number;
  reduced: boolean;
  interactive: boolean;
  children: ReactNode;
}

function Leaf({ at, number, order, turn, lean, width, height, reduced, interactive, children }: LeafProps) {
  const progress = useDerivedValue(() => Math.max(0, Math.min(1, turn.get() - at)));
  const fold = useDerivedValue(() => (reduced ? 0 : progress.get()));
  const style = useAnimatedStyle(() => ({
    opacity: progress.get() >= 0.999 ? 0 : reduced ? 1 - progress.get() : 1,
  }));
  return (
    <Animated.View
      pointerEvents={interactive ? 'box-none' : 'none'}
      accessibilityElementsHidden={!interactive}
      importantForAccessibility={interactive ? 'auto' : 'no-hide-descendants'}
      aria-hidden={!interactive}
      style={[StyleSheet.absoluteFill, { zIndex: order }, style]}>
      <Fold
        width={width}
        height={height}
        progress={fold}
        lean={lean}
        maxLean={13}
        curl={58}
        back={<Paper width={width} height={height} number={number + 1} reverse />}>
        {children}
      </Fold>
    </Animated.View>
  );
}
