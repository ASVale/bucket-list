import { Canvas, Rect, Shader } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { PixelRatio, Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, useLongPressGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { shiftAt, type Rack, type RackContainer, type RackShelf } from '../engines/rack';
import { dayMonthYear } from '../shared/dates';
import { woodShader } from './glass';
import { shelfLeft, type Metrics } from './layout';
import { lookOf, tempOf } from './look';
import type { Stage } from './stage';
import { Vial, type ShelfMotion } from './Vial';
import { NextTag, VialLabel } from './VialLabel';
import type { VialWords } from './wording';

const PX = 1 / PixelRatio.get();
/** A finger may scroll the page from here. On the web the gesture has to say so itself: what the detector says is lost when the gesture is set again. */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

export interface VialHandlers {
  open: (id: string) => void;
  /** Worklets: called from the gesture on the UI thread. */
  begin: (id: string, quick: boolean) => void;
  release: (id: string) => void;
  /** Fill without holding, for assistive technology. */
  fill: (id: string) => void;
}

export interface ShelfProps {
  shelf: RackShelf;
  m: Metrics;
  stage: Stage;
  handlers: VialHandlers;
  words: VialWords;
  /** The move in progress, if it touches this shelf. */
  move: Rack['move'];
  /** A vial on its way off this shelf to its neighbour, drawn as it goes. */
  leaving: RackContainer | null;
  /** The rack has only this shelf. */
  alone: boolean;
}

/** One shelf: a single drawing for the glass and wood, live text over it. */
export const Shelf = memo(function Shelf({
  shelf,
  m,
  stage,
  handlers,
  words,
  move,
  leaving,
  alone,
}: ShelfProps) {
  const { containers, index: row } = shelf;
  const left = shelfLeft(m, containers.length, alone);
  const drawn = useMemo(
    () => (leaving ? [...containers, leaving] : containers),
    [containers, leaving],
  );
  const looks = useMemo(() => drawn.map((container) => lookOf(container.item)), [drawn]);
  const motion = useShelfMotion(stage, m, row, looks, move?.key ?? 0);

  const forward = move ? move.from > move.to : false;
  const columnOf = (container: RackContainer) =>
    container === leaving ? (forward ? containers.length : -1) : container.column;

  const wood = useMemo(() => {
    const narrow = alone && containers.length < 3;
    const margin = narrow ? m.pitch * 0.55 : 0;
    return {
      uX: narrow
        ? [left - margin, left + containers.length * m.pitch + margin]
        : [m.left - 4, m.width - m.left + 4],
      uTop: m.railTop,
      uDepth: m.railDepth,
      uFront: m.railFront,
      uLeft: left,
      uPitch: m.pitch,
      uR: m.radius,
      uSeed: (row * 7.31) % 19,
      uPx: PX,
    };
  }, [alone, containers.length, left, m, row]);

  return (
    <View style={{ height: m.rowHeight }}>
      <Canvas
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, width: m.width, height: m.canvasHeight }}>
        <Rect x={0} y={m.railTop} width={m.width} height={m.canvasHeight - m.railTop}>
          <Shader source={woodShader} uniforms={wood} />
        </Rect>
        {drawn.map((container, index) => (
          <Vial
            key={index}
            m={m}
            look={looks[index]}
            index={index}
            x={left + columnOf(container) * m.pitch}
            shift={shiftAt(container.slot, move)}
            leaving={container === leaving}
            arriving={container.item.id === move?.id}
            motion={motion}
          />
        ))}
      </Canvas>
      {drawn.map((container, index) => (
        <VialSpot
          // Remounted for each move, so the first frame already has the offset.
          key={`${container.item.id}:${move?.key ?? 0}`}
          container={container}
          index={index}
          x={left + columnOf(container) * m.pitch}
          shift={shiftAt(container.slot, move)}
          leaving={container === leaving}
          arriving={container.item.id === move?.id}
          m={m}
          motion={motion}
          handlers={handlers}
          words={words}
        />
      ))}
    </View>
  );
});

/**
 * Narrow the stage to one shelf. Off-screen shelves, and shelves with nothing
 * in motion, get values that do not change, so they are not redrawn.
 */
function useShelfMotion(
  stage: Stage,
  m: Metrics,
  row: number,
  looks: { id: string; filled: boolean }[],
  moveKey: number,
): ShelfMotion {
  const {
    clock, slosh, chop, calm, scrollY, viewHeight, pouringId, pour, bubbles, cork, corkY,
    carried, progress, pickedId, lift,
  } = stage;
  const ids = useMemo(() => looks.map((look) => look.id), [looks]);
  const wet = looks.some((look) => look.filled);
  const top = row * m.rowHeight;
  const height = m.rowHeight;

  const pouring = useDerivedValue(() => (pouringId.value ? ids.indexOf(pouringId.value) : -1), [ids]);
  const absent = useDerivedValue(
    () => (carried.value ? ids.indexOf(carried.value.look.id) : -1),
    [ids],
  );
  const picked = useDerivedValue(() => (pickedId.value ? ids.indexOf(pickedId.value) : -1), [ids]);
  const live = useDerivedValue(
    () =>
      (wet || pouring.value >= 0) &&
      top + height > scrollY.value &&
      top < scrollY.value + viewHeight.value,
    [wet, top, height],
  );

  const gated = (value: SharedValue<number>, on: SharedValue<boolean>) => {
    'worklet';
    return on.value ? value.value : 0;
  };
  const isPouring = useDerivedValue(() => pouring.value >= 0);
  const isPicked = useDerivedValue(() => picked.value >= 0);

  return {
    time: useDerivedValue(() => gated(clock, live)),
    slosh: useDerivedValue(() => gated(slosh, live)),
    chop: useDerivedValue(() => gated(chop, live)),
    calm: useDerivedValue(() => gated(calm, live)),
    pouring,
    pour: useDerivedValue(() => gated(pour, isPouring)),
    bubbles: useDerivedValue(() => gated(bubbles, isPouring)),
    cork: useDerivedValue(() => gated(cork, isPouring)),
    corkY: useDerivedValue(() => gated(corkY, isPouring)),
    absent,
    picked,
    lift: useDerivedValue(() => gated(lift, isPicked)),
    moved: useDerivedValue(
      () => (moveKey === 0 ? 1 : Math.max(0, Math.min(1, progress.value - (moveKey - 1)))),
      [moveKey],
    ),
  };
}

interface VialSpotProps {
  container: RackContainer;
  index: number;
  x: number;
  shift: number;
  leaving: boolean;
  arriving: boolean;
  m: Metrics;
  motion: ShelfMotion;
  handlers: VialHandlers;
  words: VialWords;
}

/** The touchable column over one vial: gestures, label, tag, and its name for VoiceOver. */
function VialSpot({ container, index, x, shift, leaving, arriving, m, motion, handlers, words }: VialSpotProps) {
  const { item, filled, isNext } = container;
  const { absent, picked, lift, moved } = motion;
  const { pitch, radius } = m;
  const id = item.id;
  const { open, begin, release, fill } = handlers;

  const hold = useLongPressGesture({
    minDuration: 190,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    maxDistance: 16,
    enabled: !filled && !leaving,
    onActivate: () => {
      'worklet';
      begin(id, false);
    },
    onFinalize: () => {
      'worklet';
      release(id);
    },
  });
  const tap = useTapGesture({
    maxDuration: filled ? 600 : 260,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    maxDistance: 12,
    enabled: !leaving,
    onActivate: () => {
      'worklet';
      scheduleOnRN(open, id);
    },
  });
  const gesture = useCompetingGestures(hold, tap);

  const place = useAnimatedStyle(() => ({
    opacity: absent.value === index || (arriving && moved.value === 0) ? 0 : leaving ? 1 - moved.value : 1,
    transform: [{ translateX: shift * pitch * (1 - moved.value) }],
  }));
  const raised = useAnimatedStyle(() => ({
    transform: [{ translateY: picked.value === index ? -lift.value * radius * 0.5 : 0 }],
  }));

  const temp = tempOf(item);
  const label = filled
    ? [`${item.title}, ${words.done}${item.doneAt ? ` ${dayMonthYear(item.doneAt)}` : ''}`, temp]
    : [`${item.title}, still ${words.todo}`, isNext ? 'next' : ''];

  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label.filter(Boolean).join(', ')}
        accessibilityHint={filled ? `Opens this ${words.one}` : `Opens this ${words.one}. Hold to fill its vial.`}
        accessibilityActions={
          filled
            ? [{ name: 'activate', label: 'Open' }]
            : [
                { name: 'activate', label: 'Open' },
                { name: 'fill', label: `Fill the vial: ${item.title}` },
              ]
        }
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'fill') fill(id);
          else open(id);
        }}
        accessibilityElementsHidden={leaving}
        style={[styles.spot, { left: x, width: pitch, height: m.rowHeight }, place]}>
        {isNext ? (
          <Animated.View style={[StyleSheet.absoluteFill, raised]}>
            <NextTag m={m} />
          </Animated.View>
        ) : null}
        <View style={{ marginTop: m.labelY }}>
          <VialLabel item={item} m={m} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ spot: { position: 'absolute', top: 0 } });
