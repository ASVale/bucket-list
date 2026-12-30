import { Group, Rect, Shader } from '@shopify/react-native-skia';
import { PixelRatio } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { vialShader } from './glass';
import type { Metrics } from './layout';
import type { Look } from './look';

const PX = 1 / PixelRatio.get();

export interface VialState {
  /** 0–1 of this vial's own level. */
  pour: number;
  solid: number;
  cork: number;
  corkY: number;
  bubbles: number;
  time: number;
  slosh: number;
  chop: number;
  calm: number;
  ground: number;
  alpha: number;
}

/** The shader's numbers for one vial at one moment. */
export function vialUniforms(m: Metrics, look: Look, s: VialState) {
  'worklet';
  const phase = look.seed * 6.283;
  const sway =
    s.calm *
    (0.03 * Math.sin(s.time * (1.1 + look.seed * 0.5) + phase) + 0.014 * Math.sin(s.time * 2.3 + phase * 3));
  return {
    uC: [m.pitch / 2, m.rimY],
    uR: m.radius,
    uH: m.tubeHeight,
    uPx: PX,
    uLevel: look.level * s.pour,
    uSolid: s.solid,
    uCork: s.cork,
    uCorkY: s.corkY,
    uTime: s.time,
    // Each vial answers a little differently, or the row moves like a machine.
    uTilt: s.slosh * (0.85 + look.seed * 0.3) + sway,
    uChop: s.chop,
    uBubbles: s.bubbles,
    uSeed: look.seed,
    uGround: s.ground,
    uAlpha: s.alpha,
    uCol: look.rgb,
  };
}

/** The moving values of one shelf, already narrowed to that shelf. */
export interface ShelfMotion {
  time: SharedValue<number>;
  slosh: SharedValue<number>;
  chop: SharedValue<number>;
  calm: SharedValue<number>;
  /** Index of the pouring vial in the shelf's drawing order, or -1. */
  pouring: SharedValue<number>;
  pour: SharedValue<number>;
  bubbles: SharedValue<number>;
  cork: SharedValue<number>;
  corkY: SharedValue<number>;
  /** Index of the vial that is off the shelf being carried, or -1. */
  absent: SharedValue<number>;
  picked: SharedValue<number>;
  lift: SharedValue<number>;
  /** 0–1 through the current move. */
  moved: SharedValue<number>;
}

export interface VialProps {
  m: Metrics;
  look: Look;
  index: number;
  /** Left edge of its column. */
  x: number;
  /** Columns it has still to travel at the start of a move. */
  shift: number;
  /** It leaves this shelf during the move. */
  leaving: boolean;
  /** It is the one being carried here; not drawn until it has set off. */
  arriving: boolean;
  motion: ShelfMotion;
}

export function Vial({ m, look, index, x, shift, leaving, arriving, motion }: VialProps) {
  const { time, slosh, chop, calm, pouring, pour, bubbles, cork, corkY, absent, picked, lift, moved } =
    motion;
  const { pitch, radius } = m;

  const uniforms = useDerivedValue(() => {
    const active = pouring.value === index;
    const rest = look.filled ? 1 : 0;
    const poured = active ? pour.value : rest;
    const raised = picked.value === index ? lift.value : 0;
    return vialUniforms(m, look, {
      pour: poured,
      solid: active ? Math.min(1, poured * 2.2) : rest,
      cork: active ? cork.value : rest,
      corkY: active ? corkY.value : 0,
      bubbles: active ? bubbles.value : 0,
      time: time.value,
      slosh: slosh.value,
      chop: chop.value + (active ? bubbles.value * 1.1 : 0),
      calm: calm.value,
      ground: 1 - raised,
      alpha: absent.value === index || (arriving && moved.value === 0) ? 0 : leaving ? 1 - moved.value : 1,
    });
  }, [m, look, index, leaving, arriving]);

  const transform = useDerivedValue(() => {
    const raised = picked.value === index ? lift.value : 0;
    return [
      { translateX: x + shift * pitch * (1 - moved.value) },
      { translateY: -raised * radius * 0.5 },
    ];
  }, [x, shift, pitch, radius, index]);

  return (
    <Group transform={transform}>
      <Rect x={-4} y={0} width={pitch + 8} height={m.canvasHeight}>
        <Shader source={vialShader} uniforms={uniforms} />
      </Rect>
    </Group>
  );
}
