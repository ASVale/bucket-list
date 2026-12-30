import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import type { Metrics } from './layout';
import { palette } from './palette';
import type { Stage } from './stage';
import type { Camera } from './useCamera';

export interface DropletMotion {
  slots: SharedValue<number[]>;
  /** Fractional position along `slots`. */
  hop: SharedValue<number>;
  /** 0 above the rim .. 1 in the vial. */
  fall: SharedValue<number>;
  ripple: SharedValue<number>;
  shown: SharedValue<number>;
}

const step = () => haptic.step();
const thud = () => haptic.thud();

/** Quick off the mark, quicker still, then slower and slower. */
export function hopDurations(hops: number): number[] {
  return Array.from({ length: hops }, (_, index) => {
    const along = hops <= 1 ? 1 : index / (hops - 1);
    return Math.round(56 + 60 * Math.max(0, 1 - along * 4) + 165 * along ** 3);
  });
}

/** The randomiser's shuffle: a droplet hopping from vial to vial until it falls into one. */
export function useDroplet(
  stage: Stage,
  camera: Camera,
  reduced: boolean,
  onLanded: () => void,
  perShelf: number,
): { motion: DropletMotion; run: (slots: number[], id: string) => void; clear: () => void } {
  const slots = useSharedValue<number[]>([]);
  const hop = useSharedValue(0);
  const fall = useSharedValue(0);
  const ripple = useSharedValue(0);
  const shown = useSharedValue(0);
  const { pickedId, lift } = stage;

  useAnimatedReaction(
    () => hop.value,
    (at, before) => {
      const run = slots.value;
      if (before === null || run.length === 0 || shown.value === 0) return;
      if (Math.floor(at) > Math.floor(before)) scheduleOnRN(step);
      const from = Math.min(run.length - 1, Math.floor(at));
      const to = Math.min(run.length - 1, from + 1);
      const shelf = (slot: number) => Math.floor(slot / perShelf);
      const part = at - Math.floor(at);
      camera.follow(shelf(run[from]) + (shelf(run[to]) - shelf(run[from])) * part);
    },
  );

  const run = useCallback(
    (path: number[], id: string) => {
      lift.set(withTiming(0, { duration: 120 }));
      slots.set(path);
      hop.set(0);
      fall.set(0);
      ripple.set(0);
      const last = path.length - 1;
      const land = () => {
        'worklet';
        camera.show(Math.floor(path[last] / perShelf), 260);
        fall.set(withTiming(1, { duration: reduced ? 1 : 170, easing: Easing.in(Easing.quad) }, (done) => {
          if (!done) return;
          shown.set(0);
          scheduleOnRN(thud);
          pickedId.set(id);
          lift.set(reduced ? withTiming(1, { duration: 180 }) : withSpring(1, { damping: 11, stiffness: 190 }));
          ripple.set(withTiming(1, { duration: reduced ? 1 : 900, easing: Easing.out(Easing.quad) }));
          scheduleOnRN(onLanded);
        }));
      };
      shown.set(withTiming(1, { duration: 140 }));
      if (reduced || last < 1) {
        hop.set(last);
        fall.set(withDelay(260, withTiming(0.01, { duration: 1 }, (done) => {
          if (done) land();
        })));
        return;
      }
      const times = hopDurations(last);
      const steps = times.map((duration, index) =>
        withTiming(index + 1, { duration, easing: Easing.linear }, (done) => {
          'worklet';
          if (done && index === last - 1) land();
        }),
      );
      hop.set(withDelay(120, withSequence(...steps)));
    },
    [camera, fall, hop, lift, onLanded, pickedId, reduced, ripple, shown, slots, perShelf],
  );

  const clear = useCallback(() => {
    shown.set(0);
    lift.set(withTiming(0, { duration: 200 }, (done) => {
      if (done) pickedId.set(null);
    }));
  }, [lift, pickedId, shown]);

  const motion = useMemo(
    () => ({ slots, hop, fall, ripple, shown }),
    [slots, hop, fall, ripple, shown],
  );
  return { motion, run, clear };
}

export function Droplet({
  motion,
  scrollY,
  m,
  left,
}: {
  motion: DropletMotion;
  scrollY: SharedValue<number>;
  m: Metrics;
  left: number;
}) {
  const { slots, hop, fall, ripple, shown } = motion;
  const { perShelf, pitch, radius, rowHeight, rimY, tubeHeight } = m;
  const width = Math.round(radius * 0.8);
  const height = Math.round(width * 1.36);

  const place = useAnimatedStyle(() => {
    const run = slots.value;
    if (run.length === 0) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scaleY: 1 }] };
    const index = Math.min(run.length - 1, Math.floor(hop.value));
    const part = hop.value - index;
    const from = run[index];
    const to = run[Math.min(run.length - 1, index + 1)];
    const x = (slot: number) => left + ((slot % perShelf) + 0.5) * pitch;
    const y = (slot: number) => Math.floor(slot / perShelf) * rowHeight + rimY;
    const arc = Math.sin(part * Math.PI);
    const top = y(from) + (y(to) - y(from)) * part - height - arc * radius * 0.95 - scrollY.value;
    // Gone before it would cross the heading, when the list has yet to catch up.
    const below = Math.max(0, Math.min(1, (top + height + 10) / 20));
    return {
      opacity: Math.min(shown.value, 1 - Math.max(0, fall.value - 0.8) * 5) * below,
      transform: [
        { translateX: x(from) + (x(to) - x(from)) * part - width / 2 },
        {
          translateY: top + fall.value * tubeHeight * 0.6,
        },
        // Flattened as it touches the rim, drawn out in the air.
        { scaleY: 0.78 + 0.32 * arc + fall.value * 0.2 },
      ],
    };
  }, [left, pitch, rowHeight, rimY, radius, width, height, tubeHeight]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[0, 1, 2].map((ring) => (
        <Ring key={ring} ring={ring} motion={motion} scrollY={scrollY} m={m} left={left} progress={ripple} />
      ))}
      <Animated.View style={[styles.drop, { width, height, transformOrigin: 'bottom' }, place]}>
        <Svg width={width} height={height} viewBox="0 0 20 27">
          <Defs>
            <LinearGradient id="vialDrop" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#7FD0D2" />
              <Stop offset="0.55" stopColor={palette.teal} />
              <Stop offset="1" stopColor="#0E5660" />
            </LinearGradient>
          </Defs>
          <Path d="M10 0.8C11.6 5.6 19 11.6 19 18a9 9 0 0 1-18 0C1 11.6 8.4 5.6 10 0.8Z" fill="url(#vialDrop)" />
          <Path d="M4.4 17.4c0-2.7 1.6-5.2 3-7.2" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.7} strokeLinecap="round" fill="none" />
          <Ellipse cx={13} cy={21.6} rx={3} ry={1.6} fill="#BDF0EC" fillOpacity={0.55} transform="rotate(-32 13 21.6)" />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Ring({
  ring,
  motion,
  scrollY,
  m,
  left,
  progress,
}: {
  ring: number;
  motion: DropletMotion;
  scrollY: SharedValue<number>;
  m: Metrics;
  left: number;
  progress: SharedValue<number>;
}) {
  const { slots } = motion;
  const { perShelf, pitch, radius, rowHeight, rimY } = m;
  const size = radius * 3.3;
  const style = useAnimatedStyle(() => {
    const run = slots.value;
    const p = Math.max(0, Math.min(1, progress.value * 1.5 - ring * 0.25));
    if (run.length === 0 || p <= 0 || p >= 1) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }] };
    const slot = run[run.length - 1];
    const scale = 0.3 + p * 0.9;
    return {
      opacity: (1 - p) * 0.9,
      transform: [
        { translateX: left + ((slot % perShelf) + 0.5) * pitch - size / 2 },
        { translateY: Math.floor(slot / perShelf) * rowHeight + rimY - radius * 0.5 - size / 2 - scrollY.value },
        { scaleX: scale },
        { scaleY: scale * 0.28 },
      ],
    };
  }, [ring, left, pitch, radius, rowHeight, rimY, size]);
  return <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

const styles = StyleSheet.create({
  drop: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', left: 0, top: 0, borderWidth: 2, borderColor: palette.teal },
});
