import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { Markup } from '../art/Markup';
import { PAGE } from '../look';
import { clamp, FOLDED, leaning, rolled } from './paper';

/** Room over the rolled paper for the shadow it throws on its own page. */
const CAST = 46;

/** In a browser, painted once and then only moved, and painted before it is first moved. */
const OWN_SHEET = Platform.select({ web: { willChange: 'transform, opacity' } as ViewStyle, default: undefined });

/**
 * One sheet on the wire. Its foot rolls up over it, showing the back of the
 * paper, until the whole of it is over the wire and falls behind. The same
 * sheet drawn at every point between, so it can stop at any of them.
 */
export function Sheet({ place, pos, width, height, top, children }: {
  place: number;
  /** How far through the sheets the wire is. */
  pos: SharedValue<number>;
  width: number;
  height: number;
  /** It is the one being read. The others are only looked at. */
  top: boolean;
  children: ReactNode;
}) {
  const lift = useDerivedValue(() => clamp(pos.get() - place, 0, 1));
  const fold = useDerivedValue(() => height * (1 - rolled(lift.get())));

  // The page down to the fold: a window that shortens, and the page kept still in it.
  const window = useAnimatedStyle(() => ({
    opacity: lift.get() >= FOLDED ? 0 : 1,
    transform: [{ translateY: fold.get() - height }],
  }));
  const still = useAnimatedStyle(() => ({ transform: [{ translateY: height - fold.get() }] }));
  // What it has rolled up, standing on the fold.
  const roll = useAnimatedStyle(() => {
    const up = lift.get();
    return {
      opacity: up <= 0 || up >= 1 ? 0 : 1,
      transform: [{ translateY: fold.get() - height }, { perspective: 1500 }, { rotateX: `${leaning(up)}deg` }],
    };
  });
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: fold.get() }] }));
  const unmoved = useAnimatedStyle(() => ({ transform: [{ translateY: -fold.get() }] }));
  const turnedAway = useAnimatedStyle(() => ({ opacity: 0.3 * (1 - rolled(lift.get())) }));
  // What it does to the page under it.
  const dim = useAnimatedStyle(() => ({ opacity: lift.get() <= 0 ? 0 : 0.34 * (1 - lift.get()) }));
  const cast = useAnimatedStyle(() => {
    const up = lift.get();
    return { opacity: up <= 0 || up >= 1 ? 0 : 1, transform: [{ translateY: fold.get() }] };
  });

  return (
    <View pointerEvents={top ? 'box-none' : 'none'} aria-hidden={!top} style={StyleSheet.absoluteFill}>
      <View pointerEvents="none" style={styles.clip}>
        <Animated.View style={[styles.dim, dim]} />
        <Animated.View style={[styles.cast, cast]}>
          <LinearGradient colors={['rgba(26,18,6,0.5)', 'rgba(26,18,6,0.16)', 'rgba(26,18,6,0)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </View>
      <Animated.View pointerEvents="box-none" style={[styles.clip, OWN_SHEET, window]}>
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, OWN_SHEET, still]}>{children}</Animated.View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.roll, { height: height + CAST }, OWN_SHEET, roll]}>
        <Animated.View style={[styles.back, { height: height + CAST }, OWN_SHEET, back]}>
          <LinearGradient colors={['rgba(26,18,6,0)', 'rgba(26,18,6,0.34)']} style={{ height: CAST }} />
          <View style={[styles.paper, { height }]}>
            <Markup inside={BEHIND} width={width} height={height} box={[100, 100]} />
          </View>
        </Animated.View>
        {/* The curl at the fold, and the whole of it darker while it leans away from the lamp. */}
        <Animated.View style={[styles.away, { height }, back]}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.dark, turnedAway]} />
          <Animated.View style={[StyleSheet.absoluteFill, unmoved]}>
            <LinearGradient
              colors={['rgba(255,252,240,0)', 'rgba(255,252,240,0.55)', 'rgba(70,48,16,0.06)', 'rgba(70,48,16,0.42)']}
              locations={[0, 0.45, 0.7, 1]}
              style={styles.curl}
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** The page's own ruling, faintly, through the back of the paper. */
const BEHIND = `<g stroke="#8a7a55" stroke-opacity=".17" stroke-width=".35" fill="none">${[1, 2, 3, 4, 5, 6]
  .map((i) => `<path d="M${(i * 100) / 7} 2V50"/>`)
  .join('')}${[10, 18, 26, 34, 42, 50].map((y) => `<path d="M2 ${y}H98"/>`).join('')}</g>`;

const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#1A1206' },
  dark: { backgroundColor: '#1A1206' },
  cast: { position: 'absolute', left: 0, right: 0, top: 0, height: 96 },
  roll: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', transformOrigin: '50% 100%' },
  back: { position: 'absolute', left: 0, right: 0, top: 0 },
  away: { position: 'absolute', left: 0, right: 0, top: CAST, overflow: 'hidden' },
  paper: { backgroundColor: PAGE.back },
  curl: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 64 },
});
