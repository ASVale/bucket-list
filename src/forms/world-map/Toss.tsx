import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { CoinArt } from './parts';

/** How long the coin is in the air. The map flies for as long, and they come down together. */
export const TOSS_MS = 1150;
const SIZE = 54;
const TURNS = 3.5;

/**
 * The coin, tossed: up from the button, turning over and over, and down on
 * wherever it chose. `count` goes up by one for each toss.
 */
export function Toss(props: { count: number; from: { x: number; y: number }; to: { x: number; y: number }; reduced: boolean }) {
  const { count, from, to, reduced } = props;
  const t = useSharedValue(0);
  const seen = useSharedValue(0);
  useEffect(() => {
    if (count === 0) return;
    if (reduced) {
      t.set(1);
      seen.set(withSequence(withTiming(1, { duration: 140 }), withDelay(700, withTiming(0, { duration: 220 }))));
      return;
    }
    t.set(0);
    seen.set(1);
    t.set(withTiming(1, { duration: TOSS_MS, easing: Easing.bezier(0.3, 0.1, 0.4, 1) }));
    seen.set(withDelay(TOSS_MS + 520, withTiming(0, { duration: 260 })));
  }, [count, reduced, seen, t]);

  const fx = from.x;
  const fy = from.y;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const rise = Math.max(90, Math.abs(dy) * 0.45);
  const place = useAnimatedStyle(() => {
    const at = t.get();
    const arc = Math.sin(Math.PI * at);
    return {
      opacity: seen.get(),
      transform: [
        { translateX: fx + dx * at - SIZE / 2 },
        { translateY: fy + dy * at - rise * arc - SIZE / 2 },
        { scale: 0.7 + 0.75 * arc + 0.3 * at },
        { rotate: `${(1 - at) * -40}deg` },
      ],
    };
  });
  // A coin turning over shows a thinner and thinner edge, then its other face.
  const heads = useAnimatedStyle(() => {
    const turn = Math.cos(t.get() * TURNS * 2 * Math.PI);
    return { opacity: turn < 0 ? 1 : 0, transform: [{ scaleY: Math.max(0.06, Math.abs(turn)) }] };
  });
  const tails = useAnimatedStyle(() => {
    const turn = Math.cos(t.get() * TURNS * 2 * Math.PI);
    return { opacity: turn < 0 ? 0 : 1, transform: [{ scaleY: Math.max(0.06, Math.abs(turn)) }] };
  });
  const shadow = useAnimatedStyle(() => {
    const at = t.get();
    const arc = Math.sin(Math.PI * at);
    return {
      opacity: seen.get() * (0.5 - 0.3 * arc),
      transform: [{ translateX: fx + dx * at - SIZE / 2 + 6 * arc }, { translateY: fy + dy * at - SIZE / 2 + 8 + 10 * arc }, { scale: 0.8 + 0.5 * arc }],
    };
  });
  if (count === 0) return null;
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.shadow, shadow]} />
      <Animated.View pointerEvents="none" style={[styles.coin, place]}>
        <Animated.View style={[styles.face, heads]}>
          <CoinArt size={SIZE} />
        </Animated.View>
        <Animated.View style={[styles.face, tails]}>
          <CoinArt size={SIZE} tails />
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  coin: { position: 'absolute', zIndex: 6, left: 0, top: 0, width: SIZE, height: SIZE },
  face: { position: 'absolute', left: 0, top: 0 },
  shadow: { position: 'absolute', zIndex: 6, left: 0, top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: '#000814' },
});
