import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { MatBack, MatFace, MatShadow } from './MatSides';
import type { Rect } from './metrics';
import { layOf } from './palette';

const RISE_MS = 760;
const BACK_MS = 380;
const click = () => haptic.step();

export interface PickedMatProps {
  slot: BoardSlot;
  /** Where it lies on the bar. */
  home: Rect;
  /** Where it is held up to be looked at. */
  held: Rect;
  /** True once it should go back where it came from. */
  returning: boolean;
  onReturned(): void;
}

/** The mat lifted out of the rest: spun up like a coin, then held up to you. */
export function PickedMat({ slot, home, held, returning, onReturned }: PickedMatProps) {
  const reduced = useReducedMotion();
  const { tilt } = layOf(slot.id);
  const up = useSharedValue(0);
  const spin = useSharedValue(0);
  const rock = useSharedValue(0);
  const { got } = slot;
  // It leaves the bar the way up it was lying and always ends printed side up.
  const turns = got ? 720 : 900;
  const start = got ? 180 : 0;

  const done = useRef(onReturned);
  useEffect(() => {
    done.current = onReturned;
  });
  const returned = useCallback(() => {
    haptic.thud();
    done.current();
  }, []);

  useEffect(() => {
    if (reduced) {
      up.set(withTiming(1, { duration: 180 }));
      return;
    }
    haptic.thud();
    up.set(withTiming(1, { duration: RISE_MS * 0.86, easing: Easing.bezier(0.16, 0.8, 0.3, 1) }));
    spin.set(withTiming(1, { duration: RISE_MS, easing: Easing.bezier(0.2, 0.55, 0.35, 1) }));
    // Caught: it rocks and steadies.
    rock.set(withDelay(RISE_MS * 0.9, withSequence(
      withTiming(1, { duration: 70 }),
      withSpring(0, { damping: 6, stiffness: 190, mass: 0.6 }),
    )));
  }, [reduced, rock, spin, up]);

  useEffect(() => {
    if (!returning) return;
    const duration = reduced ? 160 : BACK_MS;
    if (!reduced) spin.set(withTiming(got ? 1 : 1.2, { duration, easing: Easing.inOut(Easing.quad) }));
    up.set(withTiming(0, { duration, easing: Easing.bezier(0.5, 0, 0.8, 0.6) }, (finished) => {
      if (finished) scheduleOnRN(returned);
    }));
  }, [got, reduced, returning, returned, spin, up]);

  const angleAt = (p: number) => {
    'worklet';
    if (reduced) return 180;
    // Going back it makes one last half turn: 0.2 past the end.
    return start + (p <= 1 ? turns * p : turns + (p - 1) * 900);
  };
  useAnimatedReaction(
    () => Math.floor((angleAt(spin.get()) + 90) / 180),
    (half, before) => {
      if (before !== null && half !== before) scheduleOnRN(click);
    },
  );

  const small = home.size / held.size;
  const dx = home.x + home.size / 2 - (held.x + held.size / 2);
  const dy = home.y + home.size / 2 - (held.y + held.size / 2);
  // Values are read in the style callbacks and handed over: a style only
  // follows the shared values it can see directly.
  const ride = (face: boolean, p: number, turned: number, sway: number) => {
    'worklet';
    const angle = angleAt(turned);
    const facing = Math.cos((angle * Math.PI) / 180) < 0;
    return {
      opacity: reduced ? (face ? p : 0) : facing === face ? 1 : 0,
      transform: [
        { translateX: reduced ? 0 : dx * (1 - p) },
        { translateY: reduced ? 0 : dy * (1 - p) - Math.sin(Math.PI * p) * 34 },
        { perspective: held.size * 4 },
        { rotateY: `${face ? angle - 180 : angle}deg` },
        { scale: reduced ? 1 : small + (1 - small) * p },
        { rotate: `${tilt * (1 - p) - 4 * p + sway * 7}deg` },
      ],
    };
  };
  const backStyle = useAnimatedStyle(() => ride(false, up.get(), spin.get(), rock.get()));
  const faceStyle = useAnimatedStyle(() => ride(true, up.get(), spin.get(), rock.get()));
  const shadowStyle = useAnimatedStyle(() => {
    const p = up.get();
    const wide = reduced ? 1 : 0.25 + 0.75 * Math.abs(Math.cos((angleAt(spin.get()) * Math.PI) / 180));
    return {
      opacity: reduced ? p : 0.9,
      transform: [
        { translateX: reduced ? 0 : dx * (1 - p) + 9 * p },
        { translateY: reduced ? 0 : dy * (1 - p) + 20 * p },
        { rotate: `${-4 * p}deg` },
        { scale: reduced ? 1 : small + (1.04 - small) * p },
        { scaleX: wide },
      ],
    };
  });

  const { item } = slot;
  return (
    <View pointerEvents="none" style={[styles.holder, { left: held.x, top: held.y, width: held.size, height: held.size }]}>
      <Animated.View style={[StyleSheet.absoluteFill, shadowStyle]}>
        <MatShadow item={item} size={held.size} />
      </Animated.View>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, backStyle]}>
          <MatBack item={item} size={held.size} isNext={slot.isNext} first />
        </Animated.View>
      </View>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, faceStyle]}>
          <MatFace item={item} size={held.size} first held />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ holder: { position: 'absolute' } });
