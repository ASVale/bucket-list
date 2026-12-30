import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  useLongPressGesture,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Collection, ItemView } from '@/core';

import { haptic } from '../shared/haptics';
import type { FoyerLayout } from './layout';
import { shadowSheet, stubSheet } from './paper';
import { Paper } from './PaperImage';
import { stockFor, tearFor } from './print';
import { StubFront } from './Stub';
import { TEAR_DISTANCE, tearPose, type Pose } from './tear';
import { Upright } from './Ticket';

const SLICES = 9;
const TEETH = 7;
const SPRING = { damping: 12, stiffness: 210, mass: 0.7 };

const stepHaptic = () => haptic.step();
const tapHaptic = () => haptic.tap();

/**
 * One upright sliver of the stub. The sliver nearest the outer edge turns the
 * most, so together they curl like card being pulled.
 */
function Sliver({
  index,
  width,
  height,
  curl,
  children,
  shade,
}: {
  index: number;
  width: number;
  height: number;
  curl: SharedValue<number>;
  children: React.ReactNode;
  shade: React.ReactNode;
}) {
  const slice = Math.ceil(width / SLICES);
  const first = index === 0;
  const last = index === SLICES - 1;
  const start = index * slice - (first ? 4 : 0);
  // One point of overlap hides the joins between slivers.
  const end = last ? width + 4 : (index + 1) * slice + 1;
  const wide = end - start;

  const style = useAnimatedStyle(() => {
    const lean = (at: number) => Math.max(0, curl.value) * 1.05 * Math.pow((at + 0.5) / SLICES, 1.4);
    let x = 0;
    for (let before = 0; before < index; before++) x += slice * (Math.cos(lean(before)) - 1);
    const squash = Math.cos(lean(index));
    return { transform: [{ translateX: x - (wide * (1 - squash)) / 2 }, { scaleX: squash }] };
  });
  const shadeStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, curl.value) * 0.42 * Math.pow((index + 0.5) / SLICES, 1.6),
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: start, top: -4, width: wide, height: height + 8, overflow: 'hidden' },
        style,
      ]}>
      <View style={{ position: 'absolute', left: -start, top: 4, width, height }}>
        {children}
        <Animated.View style={[StyleSheet.absoluteFill, shadeStyle]}>{shade}</Animated.View>
      </View>
    </Animated.View>
  );
}

export interface TearStubProps {
  item: ItemView;
  collection: Collection;
  layout: FoyerLayout;
  /** 0–1: how much of the perforation has gone. The ticket leans with it. */
  pull: SharedValue<number>;
  /** Receives where the stub was at the instant it came away. */
  pose: SharedValue<Pose>;
  /** True once it has come away: another stub is drawn in its place, in flight. */
  gone: boolean;
  onTorn: () => void;
  onHint: () => void;
}

/** The coloured end of tonight's ticket. Drag it, or hold it, to tear it off. */
export function TearStub(props: TearStubProps) {
  const { item, collection, layout, pull, pose, gone, onTorn, onHint } = props;
  const { h, stubW } = layout.ticket;
  const still = useReducedMotion();
  const from = useSharedValue(1);
  const torn = useSharedValue(false);
  const tooth = useSharedValue(0);

  const comeAway = useCallback(() => {
    'worklet';
    if (torn.value) return;
    torn.set(true);
    pose.set(tearPose(1, from.value, stubW, h));
    scheduleOnRN(onTorn);
  }, [from, h, onTorn, pose, stubW, torn]);

  const rip = useCallback(() => {
    'worklet';
    if (torn.value) return;
    pull.set(
      withTiming(1, { duration: still ? 1 : 300, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) comeAway();
      }),
    );
  }, [comeAway, pull, still, torn]);

  const pan = usePanGesture({
    minDistance: 5,
    onActivate: (event) => {
      'worklet';
      from.set(event.translationY < -3 || event.y - event.translationY > h * 0.66 ? -1 : 1);
      tooth.set(0);
      scheduleOnRN(tapHaptic);
    },
    onUpdate: (event) => {
      'worklet';
      if (torn.value) return;
      const away = Math.hypot(Math.max(0, event.translationX), event.translationY * 0.8);
      pull.set(Math.min(1, away / TEAR_DISTANCE));
      const passed = Math.floor(pull.value * TEETH);
      if (passed !== tooth.value) {
        tooth.set(passed);
        scheduleOnRN(stepHaptic);
      }
      if (pull.value >= 1) comeAway();
    },
    onFinalize: () => {
      'worklet';
      if (!torn.value && pull.value > 0) pull.set(withSpring(0, SPRING));
    },
  });
  const hold = useLongPressGesture({
    minDuration: 480,
    maxDistance: 8,
    onActivate: () => {
      'worklet';
      from.set(1);
      rip();
    },
  });
  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      if (torn.value) return;
      from.set(1);
      scheduleOnRN(tapHaptic);
      scheduleOnRN(onHint);
      if (!still) {
        pull.set(withSequence(withTiming(0.4, { duration: 170 }), withSpring(0, SPRING)));
      }
    },
  });
  const gesture = useExclusiveGestures(pan, hold, tap);

  const curl = useDerivedValue(() => pull.value);
  const place = useAnimatedStyle(() => {
    const at = tearPose(pull.value, from.value, stubW, h);
    return {
      transform: [{ translateX: at.x }, { translateY: at.y }, { rotate: `${at.turn}deg` }],
    };
  });
  const shadow = useAnimatedStyle(() => ({
    transform: [{ translateX: 3 + pull.value * 5 }, { translateY: 7 + pull.value * 8 }],
  }));

  const sheet = stubSheet(h, stubW, stockFor(item), tearFor(item));
  const shade = (
    <Upright layout={layout}>
      <Paper sheet={sheet} tint="#1A0508" />
    </Upright>
  );

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Tear ticket: ${item.title}`}
        accessibilityHint={`Marks it as ${collection.wording.done}. Drag, or press and hold.`}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={rip}
        onAccessibilityTap={rip}
        style={[
          {
            position: 'absolute',
            left: layout.ticket.w - stubW,
            top: 0,
            width: stubW,
            height: h,
            opacity: gone ? 0 : 1,
          },
          place,
        ]}>
        <Animated.View style={[StyleSheet.absoluteFill, shadow]}>
          <Upright layout={layout}>
            <Paper sheet={shadowSheet('stub', h, stubW)} />
          </Upright>
        </Animated.View>
        <View
          style={StyleSheet.absoluteFill}
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {Array.from({ length: SLICES }, (_, index) => (
            <Sliver key={index} index={index} width={stubW} height={h} curl={curl} shade={shade}>
              <Upright layout={layout}>
                <StubFront item={item} collection={collection} layout={layout} />
              </Upright>
            </Sliver>
          ))}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
