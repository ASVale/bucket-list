import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { BucketLine } from '../../brand/BucketLoad';
import { useLarger } from '../../shell/larger';
import { colors, space } from '../../tokens';

const BRASS = { mid: '#EDB533', light: '#FBDD86', dark: '#8A6416' } as const;
const GREY = { mid: '#D6D1C4', light: '#F1EDE3', dark: '#8C867A' } as const;

function Bell({ ink }: { ink: { mid: string; light: string; dark: string } }) {
  return (
    <Svg width={104} height={96} viewBox="0 0 104 96">
      <Circle cx={52} cy={78} r={7.6} fill={ink.dark} />
      <Path d="M46 16Q46 8 52 8T58 16" fill="none" stroke={ink.dark} strokeWidth={3.4} strokeLinecap="round" />
      <Path d="M21 74Q32 64 32 42Q32 16 52 16T72 42Q72 64 83 74Q52 80 21 74Z" fill={ink.mid} stroke={ink.dark} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d="M39 58Q41 50 41 40Q41 26 50 22" fill="none" stroke={ink.light} strokeWidth={4.6} strokeLinecap="round" />
      <Path d="M30 67.4Q52 72 74 67.4" fill="none" stroke={ink.dark} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

/** The master switch: a bell. Off, it is grey and struck through; on, it is lit, and swings once to say so. */
export function ReminderBell({ on, busy, onPress }: { on: boolean; busy: boolean; onPress: () => void }) {
  const reduced = useReducedMotion();
  const { k } = useLarger();
  const lit = useSharedValue(on ? 1 : 0);
  const swing = useSharedValue(0);
  useEffect(() => {
    lit.set(withTiming(on ? 1 : 0, { duration: reduced ? 0 : 260 }));
  }, [on, reduced, lit]);

  const press = () => {
    haptic.thud();
    if (!on && !reduced) swing.set(withSequence(...[-16, 13, -9, 5, 0].map((to) => withTiming(to, { duration: 95 }))));
    onPress();
  };

  const bell = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.get()}deg` }] }));
  const shown = useAnimatedStyle(() => ({ opacity: lit.get() }));
  const hidden = useAnimatedStyle(() => ({ opacity: 1 - lit.get() }));

  return (
    <Pressable
      accessibilityRole="switch"
      aria-disabled={busy}
      aria-busy={busy}
      aria-checked={on}
      accessibilityLabel="Notifications"
      disabled={busy}
      onPress={press}
      style={({ pressed }) => [styles.all, { opacity: pressed ? 0.75 : 1 }]}>
      <View style={styles.stage}>
        <Animated.View pointerEvents="none" style={[styles.layer, styles.pivot, bell]}>
          <Animated.View style={[styles.layer, hidden]}>
            <Bell ink={GREY} />
          </Animated.View>
          <Animated.View style={[styles.layer, shown]}>
            <Bell ink={BRASS} />
          </Animated.View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.layer, hidden]}>
          <Svg width={104} height={96} viewBox="0 0 104 96">
            <Path d="M20 14Q50 44 85 82" fill="none" stroke={colors.card} strokeWidth={9} strokeLinecap="round" />
            <Path d="M20 14Q50 44 85 82" fill="none" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.layer, shown]}>
          <Svg width={104} height={96} viewBox="0 0 104 96">
            <Path d="M20 24Q12 36 17 50M8 20Q-2 37 6 55M84 24Q92 36 87 50M96 20Q106 37 98 55" fill="none" stroke={BRASS.dark} strokeWidth={2.4} strokeLinecap="round" />
          </Svg>
        </Animated.View>
      </View>
      <View style={[styles.words, { flexBasis: 130 * k }]}>
        {busy ? <BucketLine label="Asking" words={styles.state} /> : <Text style={styles.state}>{on ? 'Notifications are on' : 'Notifications are off'}</Text>}
        <Text style={styles.how}>{on ? 'Turn them off' : 'Turn them on'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  all: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.lg, rowGap: space.sm },
  stage: { width: 104, height: 96 },
  layer: { ...StyleSheet.absoluteFill },
  pivot: { transformOrigin: 'top' },
  words: { flexGrow: 1, flexShrink: 1 },
  state: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.5, color: colors.ink },
  how: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: '#5F5A50', textDecorationLine: 'underline' },
});
