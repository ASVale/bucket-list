import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import { Drawn } from './Drawn';
import { BEAM, beamSheet, gloomSheet, lampSheet, poolSheet } from './draw/board';
import type { Metrics } from './metrics';
import { SWING_MS, useBoardMotion } from './motion';

export interface LampControl {
  /** What it points at, measured down the board. */
  aimX: SharedValue<number>;
  aimY: SharedValue<number>;
  /** 0–1 through the swing; 1 at rest. */
  swing: SharedValue<number>;
  /** 0–1: how far the lights in the workshop are down. */
  gloom: SharedValue<number>;
  /** 0–1: whether it has anything to point at. */
  on: SharedValue<number>;
  /** Turn to a place on the board. */
  aim(x: number, y: number): void;
  /** Lights down, and swing until it settles there. */
  swingTo(x: number, y: number, wait: number): void;
  /** Lights up again. */
  rest(): void;
}

export function useLamp(reduced: boolean): LampControl {
  const aimX = useSharedValue(0);
  const aimY = useSharedValue(0);
  const swing = useSharedValue(1);
  const gloom = useSharedValue(0);
  const on = useSharedValue(0);
  return useMemo(
    () => ({
      aimX, aimY, swing, gloom, on,
      aim(x, y) {
        if (on.get() === 0 || reduced) {
          aimX.set(x);
          aimY.set(y);
        } else {
          const spring = { damping: 11, stiffness: 60, mass: 1 };
          aimX.set(withSpring(x, spring));
          aimY.set(withSpring(y, spring));
        }
        on.set(withTiming(1, { duration: 300 }));
      },
      swingTo(x, y, wait) {
        gloom.set(withTiming(1, { duration: reduced ? 160 : 380 }));
        on.set(1);
        if (reduced) {
          aimX.set(x);
          aimY.set(y);
          swing.set(1);
          return;
        }
        const duration = Math.max(240, wait);
        aimX.set(withTiming(x, { duration, easing: Easing.out(Easing.quad) }));
        aimY.set(withTiming(y, { duration, easing: Easing.out(Easing.quad) }));
        swing.set(0);
        swing.set(withTiming(1, { duration: SWING_MS, easing: Easing.linear }));
      },
      rest() {
        gloom.set(withTiming(0, { duration: 260 }));
        swing.set(1);
      },
    }),
    [aimX, aimY, gloom, on, reduced, swing],
  );
}

const click = () => haptic.step();
const TURNS = 2.75;

/**
 * The inspection lamp over the board. At rest it shines on the next job, and
 * follows it as the board slides. For "swing the lamp" the workshop goes dark
 * and it swings from side to side, less each time, until it hangs still.
 */
export const Lamp = memo(function Lamp({ metrics: m, control }: { metrics: Metrics; control: LampControl }) {
  const { aimX, aimY, swing, gloom, on } = control;
  const { scrollY } = useBoardMotion();
  const { x: kx, w } = m.lamp;
  const ky = m.sign.y + 2;
  const head = w * 0.98;
  const floor = m.height - m.bench.h;

  const spot = useDerivedValue(() => {
    const s = swing.get();
    const left = Math.pow(1 - s, 1.35);
    const turn = s * Math.PI * 2 * TURNS;
    return {
      x: aimX.get() + Math.sin(turn + Math.PI / 2) * left * m.width * 0.62,
      y: aimY.get() - scrollY.get() + m.boardTop + Math.sin(turn * 0.5) * left * (floor - m.boardTop) * 0.26,
    };
  });
  // A click each time it passes the bottom of its swing.
  useAnimatedReaction(
    () => (swing.get() >= 1 || swing.get() <= 0 ? -1 : Math.floor(swing.get() * TURNS * 2 + 0.5)),
    (beat, before) => {
      if (beat >= 0 && before !== null && beat !== before) scheduleOnRN(click);
    },
  );
  /** Fades out when what it points at slides away under the sign or the bench. */
  const strength = useDerivedValue(() => {
    const { y } = spot.get();
    const inside = Math.min(1, Math.max(0, (y - m.boardTop + 30) / 40), Math.max(0, (floor + 26 - y) / 50));
    return on.get() * Math.max(gloom.get(), inside);
  });
  const angle = useDerivedValue(() => {
    const { x, y } = spot.get();
    const turn = Math.atan2(kx - x, Math.max(40, y - ky));
    const rest = 0.32;
    return rest + (turn - rest) * strength.get();
  });

  const poolSize = Math.round(Math.max(m.tool.w * 2.05, 132));
  const reach = Math.hypot(m.width, m.height) * 2.1;
  const darkness = useAnimatedStyle(() => ({
    opacity: gloom.get(),
    transform: [{ translateX: spot.get().x - reach / 2 }, { translateY: spot.get().y - reach / 2 }],
  }));
  const pool = useAnimatedStyle(() => ({
    opacity: strength.get() * (0.66 + 0.34 * gloom.get()),
    transform: [{ translateX: spot.get().x - poolSize / 2 }, { translateY: spot.get().y - (poolSize * 1.12) / 2 }],
  }));
  const beam = useAnimatedStyle(() => {
    const { x, y } = spot.get();
    const far = Math.hypot(x - kx, y - ky);
    return {
      opacity: strength.get() * (0.5 + 0.4 * gloom.get()),
      transform: [{ rotate: `${angle.get()}rad` }, { scaleY: far / BEAM.h }],
    };
  });
  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}rad` }] }));
  const lit = useAnimatedStyle(() => ({ opacity: strength.get() }));

  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.at, { width: reach, height: reach }, darkness]}>
        <Drawn sheet={gloomSheet(reach, poolSize * 0.62)} />
      </Animated.View>
      <Animated.View style={[styles.at, pool]}>
        <Drawn sheet={poolSheet(poolSize)} />
      </Animated.View>
      <Animated.View style={[styles.at, { left: kx - BEAM.w / 2, top: ky, width: BEAM.w, height: BEAM.h, transformOrigin: 'center top' }, beam]}>
        <Drawn sheet={beamSheet()} />
      </Animated.View>
      <View style={[styles.cord, { left: kx - 1.75, height: ky + 24 }]} />
      <Animated.View style={[styles.at, { left: kx - w / 2, top: ky, width: w, height: head, transformOrigin: 'center top' }, turned]}>
        <Drawn sheet={lampSheet(w, false)} />
        <Animated.View style={[StyleSheet.absoluteFill, lit]}>
          <Drawn sheet={lampSheet(w, true)} />
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  at: { position: 'absolute', left: 0, top: 0 },
  cord: { position: 'absolute', top: -20, width: 3.5, backgroundColor: '#1B1C1E', borderRightWidth: 1, borderRightColor: '#55585C' },
});
