import { PLAIN } from '@/ui/a11y/textScale';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { Sketch } from '../../sketch/Sketch';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, space } from '../../tokens';

export const SCALE = PLAIN;

interface SectionProps {
  title: string;
  /** What the drawing below says, in a sentence. */
  says?: string;
  children?: ReactNode;
}

export function Section({ title, says, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={SCALE} style={styles.title}>
        {title}
      </Text>
      {says ? (
        <Text maxFontSizeMultiplier={SCALE} style={styles.says}>
          {says}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const GHOSTS = {
  line: 'M4 40C16 38 18 30 28 30S42 16 52 14S64 8 72 6',
  bars: 'M8 42V28h10v14M26 42V16h10v26M44 42V32h10v10M62 42V8h10v34',
  dots: 'M10 40h0.1M24 40h0.1M38 40h0.1M52 40h0.1M66 40h0.1M38 29h0.1M52 29h0.1M66 29h0.1M52 18h0.1',
} as const;

/** The place kept for a chart, and exactly what it is waiting for. */
export function NotYet({ ghost, text }: { ghost: keyof typeof GHOSTS; text: string }) {
  const { large } = useWordSize();
  return (
    <View style={[styles.notYet, large && styles.wrap]}>
      <Sketch mark="box" dashed color={colors.faint} strokeWidth={1.3} seed={text.length} />
      <Svg width={80} height={48} aria-hidden>
        <Path
          d={GHOSTS[ghost]}
          stroke={colors.faint}
          strokeWidth={ghost === 'dots' ? 8 : 1.6}
          strokeDasharray={ghost === 'dots' ? undefined : '4 4'}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Text maxFontSizeMultiplier={SCALE} style={[styles.notYetText, large && styles.beside]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  title: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3, color: colors.ink },
  says: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.pencil, marginTop: -4 },
  notYet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  wrap: { flexWrap: 'wrap' },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 180 },
  notYetText: { flex: 1, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
});
