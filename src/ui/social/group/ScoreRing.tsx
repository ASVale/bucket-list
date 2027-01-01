import { StyleSheet, Text, View } from 'react-native';

import { score as formatScore } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';

import { Sketch } from '../../sketch/Sketch';
import { useWordSize } from '../../sketch/useWordSize';
import { colors } from '../../tokens';

const SIZES = { row: { width: 42, height: 31, text: 13 }, one: { width: 62, height: 45, text: 19 } } as const;

/** A score out of 10 with a pencil ring round it, small enough for the end of a line. Whatever holds it says it aloud. */
export function ScoreRing({ value, size = 'one', colour = colors.ink, seed = 3 }: { value: number; size?: keyof typeof SIZES; colour?: string; seed?: number }) {
  const { width, height, text } = SIZES[size];
  const grow = Math.min(1.5, useWordSize().scale);
  return (
    <View style={[styles.box, { width: width * grow, height: height * grow }]} aria-hidden importantForAccessibility="no-hide-descendants">
      <Text allowFontScaling={false} style={[styles.text, { fontSize: text * grow * (value >= 9.95 ? 0.87 : 1), color: colour }]}>{formatScore(value)}</Text>
      <Sketch mark="ring" color={colour} strokeWidth={size === 'row' ? 1.2 : 1.7} seed={seed} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: font.mono.bold, letterSpacing: -0.5 },
});
