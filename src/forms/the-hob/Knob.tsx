import { useCallback, useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { dialSheet, knobSheet } from './draw/room';

/** Degrees round from off to full on. */
const FULL = 180;
/** Let go nearer to off than this and it clicks home. */
const NEAR = 96;
export const TURN_MS = 420;

/**
 * The knob of the lit ring. Turn it back to off, by the finger or with a press,
 * and the gas goes with it (`gas`): that is how a dish is ticked.
 */
export function Knob({ size, gas, on, label, onOff }: {
  size: number;
  gas: SharedValue<number>;
  /** The ring is lit, so there is something to turn off. */
  on: boolean;
  label: string;
  onOff(): void;
}) {
  const still = useReducedMotion();
  const turn = useSharedValue(on ? FULL : 0);
  const from = useSharedValue({ angle: 0, turn: FULL });
  const done = useRef(false);
  useEffect(() => {
    // Turned off by hand: it is on its way round already.
    if (!on && done.current) return;
    done.current = false;
    turn.set(withTiming(on ? FULL : 0, { duration: still ? 0 : on ? 340 : 200 }));
    gas.set(withTiming(on ? 1 : 0, { duration: 200 }));
  }, [on, still, turn, gas]);

  const off = useCallback(() => {
    if (done.current || !on) return;
    done.current = true;
    const ms = still ? 60 : TURN_MS;
    turn.set(withTiming(0, { duration: ms, easing: Easing.inOut(Easing.cubic) }));
    gas.set(withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) }));
    setTimeout(haptic.thud, ms);
    onOff();
  }, [on, still, turn, gas, onOff]);

  const box = size + 12;
  const angleAt = (x: number, y: number) => {
    'worklet';
    return (Math.atan2(y - box / 2, x - box / 2) * 180) / Math.PI;
  };
  const pan = usePanGesture({
    enabled: on,
    minDistance: 6,
    onBegin: (event) => {
      'worklet';
      from.set({ angle: angleAt(event.x, event.y), turn: turn.get() });
    },
    onUpdate: (event) => {
      'worklet';
      const { angle, turn: was } = from.get();
      let by = angleAt(event.x, event.y) - angle;
      if (by > 180) by -= 360;
      if (by < -180) by += 360;
      // It is off either way round.
      const to = Math.min(FULL, Math.max(0, was - Math.abs(by)));
      turn.set(to);
      gas.set(Math.min(1, to / FULL + 0.12));
    },
    onDeactivate: () => {
      'worklet';
      if (turn.get() < NEAR) scheduleOnRN(off);
      else {
        turn.set(withSpring(FULL, { damping: 15, stiffness: 190 }));
        gas.set(withTiming(1, { duration: 160 }));
      }
    },
  });
  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const ring = dialSheet(size + 12);
  const knob = knobSheet(size - 10);
  return (
    <GestureDetector gesture={pan}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => {
          haptic.tap();
          off();
        }}
        style={{ width: box, height: box }}>
        <SheetImage sheet={ring} />
        <Animated.View style={[{ position: 'absolute', left: 11, top: 11, width: size - 10, height: size - 10 }, turning]}>
          <View pointerEvents="none"><SheetImage sheet={knob} /></View>
        </Animated.View>
      </Pressable>
    </GestureDetector>
  );
}
