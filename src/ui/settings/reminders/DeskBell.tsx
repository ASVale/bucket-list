import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { useLarger } from '../../shell/larger';
import { colors, space } from '../../tokens';
import { BRASS } from '../wood';
import { BucketLine } from '@/ui/brand/BucketLoad';

/**
 * The master switch: a shop-counter bell. Off, there is a duster over it; on,
 * it is out and it rings once to say so.
 */
export function DeskBell({ on, busy, onPress }: { on: boolean; busy: boolean; onPress: () => void }) {
  const reduced = useReducedMotion();
  const { k } = useLarger();
  const cloth = useSharedValue(on ? 0 : 1);
  const swing = useSharedValue(0);
  const ring = useSharedValue(on ? 0.5 : 0);
  useEffect(() => {
    const ms = reduced ? 0 : 300;
    cloth.set(withTiming(on ? 0 : 1, { duration: ms }));
    ring.set(withTiming(on ? 0.5 : 0, { duration: ms }));
  }, [on, reduced, cloth, ring]);

  const press = () => {
    haptic.thud();
    if (!on && !reduced) {
      swing.set(
        withSequence(...[-7, 6, -4, 2.5, 0].map((to) => withTiming(to, { duration: 85 }))),
      );
    }
    onPress();
  };

  const bell = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.get()}deg` }] }));
  const waves = useAnimatedStyle(() => ({ opacity: ring.get() }));
  const duster = useAnimatedStyle(() => ({
    opacity: cloth.get(),
    transform: [{ translateY: (cloth.get() - 1) * 34 }, { rotate: `${(cloth.get() - 1) * 14}deg` }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      aria-disabled={busy}
      aria-busy={busy}
      aria-checked={on}
      accessibilityLabel="Reminders"
      disabled={busy}
      onPress={press}
      style={({ pressed }) => [styles.counter, { transform: [{ translateY: pressed ? 2 : 0 }] }]}>
      <View style={styles.stage}>
        <Animated.View pointerEvents="none" style={[styles.layer, waves]}>
          <Svg width={132} height={96} viewBox="0 0 132 96">
            <Path d="M16 34Q6 50 14 68M27 41Q21 51 26 62M116 34Q126 50 118 68M105 41Q111 51 106 62" fill="none" stroke="#7A5512" strokeWidth={2.4} strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.layer, styles.pivot, bell]}>
          <Svg width={132} height={96} viewBox="0 0 132 96">
            <Ellipse cx={69} cy={86} rx={42} ry={6} fill="#3C2814" opacity={0.22} />
            <Path d="M61 22H71V30H61Z" fill={BRASS.dark} />
            <Path d="M58 15Q58 11 66 11T74 15V22H58Z" fill={BRASS.mid} stroke={BRASS.dark} strokeWidth={1} />
            <Path d="M34 74Q32 30 66 29T98 74Z" fill={BRASS.mid} stroke={BRASS.dark} strokeWidth={1.2} />
            <Path d="M43 68Q41 38 62 35" fill="none" stroke={BRASS.light} strokeWidth={5} strokeLinecap="round" />
            <Path d="M88 70Q91 52 82 42" fill="none" stroke="#B58A2E" strokeWidth={4} strokeLinecap="round" />
            <Path d="M28 74H104L107 84H25Z" fill="#3E3324" />
            <Path d="M29 76H103" stroke="#6E5C40" strokeWidth={1.6} />
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.layer, duster]}>
          <Svg width={132} height={96} viewBox="0 0 132 96">
            <Path d="M66 6Q90 10 97 34Q102 52 112 66L100 63L95 73L83 64L73 75L62 65L50 74L42 63L22 69Q33 50 37 34Q44 9 66 6Z" fill="#C9D8E0" stroke="#8FA6B2" strokeWidth={1.2} strokeLinejoin="round" />
            <Path d="M66 8Q60 30 62 63M66 8Q48 28 42 61M66 8Q82 30 83 62M66 8Q92 30 100 62M41 28Q64 38 94 27M36 44Q64 54 101 44" fill="none" stroke="#C0564E" strokeOpacity={0.6} strokeWidth={2} />
          </Svg>
        </Animated.View>
      </View>
      <View style={[styles.words, { flexBasis: 130 * k }]}>
        {busy ? <BucketLine label="Asking" words={styles.state} /> : <Text style={styles.state}>{on ? 'Reminders are on' : 'Reminders are off'}</Text>}
        <Text style={styles.how}>{on ? 'Press the bell to cover it up' : 'Press the bell to uncover it'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  counter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.lg, rowGap: space.sm },
  stage: { width: 132, height: 96 },
  layer: { ...StyleSheet.absoluteFill },
  pivot: { transformOrigin: 'bottom' },
  words: { flexGrow: 1, flexShrink: 1 },
  state: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.5, color: colors.ink },
  how: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5F5A50', textDecorationLine: 'underline' },
});
