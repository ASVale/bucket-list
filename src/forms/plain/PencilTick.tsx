import { useEffect, useMemo } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { roughRing } from '@/ui/sketch/paths';
import { colors } from '@/ui/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SIZE = 34;
const RING = 29;
// Drawn past the edge of the ring, the way a real tick overshoots its box.
const TICK = 'M7.5 17.5C9.6 19.6 11.6 22.3 13.4 25.2C16.8 17.6 21.8 10.4 30 4.6';
const TICK_LENGTH = 42;

/** How long the pencil takes to draw or rub out a tick. */
export const TICK_MS = 300;

export interface PencilTickProps {
  /** Seeds the wobble, so neighbouring circles are not stamped copies. */
  seed: number;
  ticked: boolean;
  /** Half rubbed out: one more tap removes it. */
  fading?: boolean;
}

/** A pencilled circle, and the green tick drawn through it. */
export function PencilTick({ seed, ticked, fading = false }: PencilTickProps) {
  const reduced = useReducedMotion();
  const drawn = useSharedValue(ticked ? 1 : 0);
  const strength = useSharedValue(1);
  const ring = useMemo(() => roughRing(RING, RING, (seed % 23) + 1), [seed]);

  useEffect(() => {
    drawn.value = reduced
      ? ticked
        ? 1
        : 0
      : withTiming(ticked ? 1 : 0, { duration: TICK_MS, easing: Easing.bezier(0.5, 0, 0.3, 1) });
  }, [ticked, reduced, drawn]);

  useEffect(() => {
    strength.value = withTiming(fading ? 0.35 : 1, { duration: 160 });
  }, [fading, strength]);

  const tickProps = useAnimatedProps(() => ({
    strokeDashoffset: TICK_LENGTH * (1 - drawn.value),
    // A round cap would leave a dot where the stroke is about to start.
    strokeOpacity: drawn.value > 0.02 ? strength.value : 0,
  }));

  return (
    <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <Path
        d={ring}
        x={(SIZE - RING) / 2 - 1}
        y={(SIZE - RING) / 2 + 1}
        fill="none"
        stroke={ticked ? colors.faint : colors.pencil}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeDasharray={fading ? '3 4' : undefined}
      />
      <AnimatedPath
        d={TICK}
        fill="none"
        stroke={colors.tickGreen}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={`${TICK_LENGTH} ${TICK_LENGTH}`}
        animatedProps={tickProps}
      />
    </Svg>
  );
}
