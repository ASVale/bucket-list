import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export interface FlipProps {
  /** False shows the front, true the back. */
  flipped: boolean;
  front: ReactNode;
  /** Only rendered once it has been needed, then kept mounted. */
  back: ReactNode;
  /** Colour seen behind the card mid-turn. */
  backdrop: string;
}

const DURATION = 560;

/**
 * Turns the whole screen over like a card: the form is the front, the plain
 * list is literally on its back. Each face is hidden for its far half of the
 * turn by opacity rather than `backfaceVisibility`, which behaves differently
 * on iOS, Android and web. Once a turn has finished, the unseen face is taken
 * out of layout altogether (`display: 'none'`): on web a hidden face could
 * otherwise still receive taps through a `box-none` descendant, and on every
 * platform it stops the unseen face from costing anything.
 */
export function Flip({ flipped, front, back, backdrop }: FlipProps) {
  const turn = useSharedValue(flipped ? 1 : 0);
  /** The face showing once the last turn finished; null while turning. */
  const [rested, setRested] = useState<boolean | null>(flipped);

  useEffect(() => {
    turn.value = withTiming(flipped ? 1 : 0, {
      duration: DURATION,
      easing: Easing.bezier(0.45, 0, 0.2, 1),
    });
    if (rested === flipped) return;
    // Both faces must be laid out for the duration of the turn.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRested(null);
    const timer = setTimeout(() => setRested(flipped), DURATION + 40);
    return () => clearTimeout(timer);
    // `rested` is deliberately not a dependency: this runs once per flip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped, turn]);

  const frontStyle = useAnimatedStyle(() => ({
    opacity: turn.value < 0.5 ? 1 : 0,
    transform: [
      { perspective: 1600 },
      { rotateY: `${interpolate(turn.value, [0, 1], [0, 180])}deg` },
      { scale: interpolate(turn.value, [0, 0.5, 1], [1, 0.9, 1]) },
    ],
  }));

  const backStyle = useAnimatedStyle(() => ({
    opacity: turn.value >= 0.5 ? 1 : 0,
    transform: [
      { perspective: 1600 },
      { rotateY: `${interpolate(turn.value, [0, 1], [-180, 0])}deg` },
      { scale: interpolate(turn.value, [0, 0.5, 1], [1, 0.9, 1]) },
    ],
  }));

  return (
    <View style={[styles.fill, { backgroundColor: backdrop }]}>
      <Animated.View
        style={[styles.fill, styles.face, frontStyle, rested === true && styles.gone]}
        pointerEvents={flipped ? 'none' : 'auto'}>
        {front}
      </Animated.View>
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.face, backStyle, rested === false && styles.gone]}
        pointerEvents={flipped ? 'auto' : 'none'}>
        {back}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  face: { overflow: 'hidden' },
  gone: { display: 'none' },
});
