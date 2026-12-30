import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { MatBack, MatFace, MatShadow } from './MatSides';
import type { Rect } from './metrics';
import { useBarMotion } from './motion';
import { designOf } from './palette';
import { Splash } from './Splash';
import type { Hand } from './useFlipping';

/** How far the near edge comes up before the mat leaves the bar. */
const EDGE = 40;

export interface FlippingMatProps {
  slot: BoardSlot;
  hand: Hand;
  rect: Rect;
  tilt: number;
  onLand(rect: Rect): void;
  onSettled(slot: BoardSlot): void;
}

/**
 * The mat while it is being turned over. Its near edge follows `lift`; then it
 * hops off the bar, turns over in the air and slaps down on its other side.
 */
export function FlippingMat({ slot, hand, rect, tilt, onLand, onSettled }: FlippingMatProps) {
  const reduced = useReducedMotion();
  const { lift } = useBarMotion();
  const { size } = rect;
  const air = useSharedValue(0);
  const press = useSharedValue(1);
  const wobble = useSharedValue(0);
  const splash = useSharedValue(0);
  const { flying } = hand;
  const through = 180 - EDGE;

  const latest = useRef({ slot, rect, onLand, onSettled });
  useEffect(() => {
    latest.current = { slot, rect, onLand, onSettled };
  });
  const land = useCallback(() => {
    haptic.thud();
    latest.current.onLand(latest.current.rect);
  }, []);
  const settled = useCallback(() => {
    latest.current.onSettled(latest.current.slot);
  }, []);

  useEffect(() => {
    if (!flying) return;
    if (reduced) {
      air.set(withTiming(1, { duration: 200 }, () => {
        scheduleOnRN(land);
        scheduleOnRN(settled);
      }));
      return;
    }
    const flight = 430;
    air.set(withTiming(1, { duration: flight, easing: Easing.bezier(0.3, 0.35, 0.75, 0.8) }, () => {
      scheduleOnRN(land);
    }));
    press.set(withDelay(flight, withSequence(
      withTiming(0.93, { duration: 45 }),
      withSpring(1, { damping: 9, stiffness: 420, mass: 0.6 }),
    )));
    wobble.set(withDelay(flight, withSequence(
      withTiming(tilt > 0 ? 3.4 : -3.4, { duration: 60 }),
      withSpring(0, { damping: 7, stiffness: 300, mass: 0.6 }),
    )));
    splash.set(withDelay(flight, withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) }, () => {
      scheduleOnRN(settled);
    })));
  }, [flying, reduced, tilt, air, press, wobble, splash, land, settled]);

  // Both sides ride the same path; each shows only while it faces you. Done
  // with opacity: hidden backs behave differently on iOS, Android and web.
  //
  // The shared values are read in the style callbacks themselves and handed
  // over: a style only follows values it can see directly.
  const ride = (face: boolean, up: number, flown: number, squash: number, sway: number) => {
    'worklet';
    if (reduced) {
      const shown = flown;
      return { opacity: face ? shown : 1 - shown * 0.999, transform: [{ rotate: `${tilt}deg` }] };
    }
    const angle = EDGE * up + through * flown;
    const facing = Math.cos((angle * Math.PI) / 180) >= 0;
    const arc = Math.sin(Math.PI * flown);
    // A slight shiver as it is about to go.
    const strain = flown === 0 ? Math.max(0, up - 0.6) * Math.sin(up * 60) * 1.6 : 0;
    return {
      opacity: up > 0.04 && facing !== face ? 1 : 0,
      transform: [
        { translateY: -size * (0.07 * up * (1 - flown) + 0.62 * arc) },
        { perspective: size * 4.6 },
        { rotateX: `${face ? angle - 180 : angle}deg` },
        { scale: (1 + 0.06 * up * (1 - flown) + 0.3 * arc) * squash },
        { rotate: `${tilt + strain + sway}deg` },
      ],
    };
  };
  const backStyle = useAnimatedStyle(() => ride(false, lift.get(), air.get(), press.get(), wobble.get()));
  const faceStyle = useAnimatedStyle(() => ride(true, lift.get(), air.get(), press.get(), wobble.get()));
  const shadowStyle = useAnimatedStyle(() => {
    const up = Math.max(lift.get() * 0.32 * (1 - air.get()), Math.sin(Math.PI * air.get()));
    // Edge-on, a mat casts a sliver.
    const angle = reduced ? 0 : EDGE * lift.get() + through * air.get();
    const thin = 0.35 + 0.65 * Math.abs(Math.cos((angle * Math.PI) / 180));
    return {
      opacity: (lift.get() > 0.04 ? 1 : 0) * (1 - up * 0.45),
      transform: [
        { translateX: up * size * 0.12 },
        { translateY: up * size * 0.2 },
        { rotate: `${tilt}deg` },
        { scaleX: 1 + up * 0.1 },
        { scaleY: thin * (1 + up * 0.1) },
      ],
    };
  });
  // The colour you are about to see, warming the wood under the lifted edge.
  const glowStyle = useAnimatedStyle(() => ({
    opacity: lift.get() * 0.5 * (1 - air.get()),
    transform: [{ scale: 0.8 + lift.get() * 0.42 }],
  }));

  const { item } = slot;
  const { colour } = designOf(item);
  // Each turning side sits in a flat holder of its own: iOS would otherwise
  // sort it by depth against its neighbours and slice it through the bar.
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: colour, filter: [{ blur: size * 0.09 }] }, glowStyle]} />
      <Splash colour={colour} size={size} id={slot.id} progress={splash} />
      <Animated.View style={[StyleSheet.absoluteFill, shadowStyle]}>
        <MatShadow item={item} size={size} />
      </Animated.View>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, backStyle]}>
          <MatBack item={item} size={size} isNext={slot.isNext} first />
        </Animated.View>
      </View>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, faceStyle]}>
          <MatFace item={item} size={size} first />
        </Animated.View>
      </View>
    </View>
  );
}
