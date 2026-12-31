/** Small things drawn by hand: arrows, the cross, the ring round a score. */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { score as written } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';

import { LEAF, PAGE } from './look';

const ARROWS = {
  left: 'M14 3.6Q9.6 7.6 6.6 11Q9.8 14.6 14.2 18.4',
  right: 'M8 3.6Q12.4 7.6 15.4 11Q12.2 14.6 7.8 18.4',
  down: 'M3.6 8Q7.6 12.4 11 15.4Q14.6 12.2 18.4 7.8',
} as const;

export function Arrow({ way, size = 22, color = PAGE.ink, faint = false }: { way: keyof typeof ARROWS; size?: number; color?: string; faint?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 22 22" aria-hidden opacity={faint ? 0.3 : 1}>
      <Path d={ARROWS[way]} fill="none" stroke={color} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Cross({ color = PAGE.ink, size = 20 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <Path d="M4 4.4Q10 10 16 15.8M16 4.2Q10 9.6 4.2 16" fill="none" stroke={color} strokeWidth={2.3} strokeLinecap="round" />
    </Svg>
  );
}

/** What it was given out of ten, ringed in red pencil. */
export function RingedScore({ value, k = 1 }: { value: number; k?: number }) {
  const [w, h] = [58 * k, 44 * k];
  return (
    <View accessible accessibilityLabel={`${written(value)} out of 10`} style={[styles.score, { width: w, height: h }]}>
      <Svg width={w} height={h} viewBox="0 0 42 32" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M31 4.6Q17 .8 7 7.4Q-1 15 6 23.6Q15 31.4 29 28.4Q42 24.4 40 13.6Q37 3.6 22 2.8" fill="none" stroke={PAGE.ring} strokeWidth={1.7} strokeLinecap="round" />
      </Svg>
      <Text allowFontScaling={false} style={[styles.figure, { fontSize: 19 * k, lineHeight: 26 * k }]}>{written(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  score: { alignItems: 'center', justifyContent: 'center' },
  figure: { fontFamily: font.mono.medium, color: LEAF.pen },
});
