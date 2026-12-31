import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import type { Sheet } from '../shared/sheets';
import { useClubhouse } from './clubhouse';
import { enamelSheet, type Enamel } from './draw/room';
import { C } from './palette';

const TONES = {
  green: { fill: C.green, line: C.cream, ink: C.cream },
  claret: { fill: '#7C172B', line: C.goldPale, ink: C.cream },
  cream: { fill: '#F3EBD5', line: C.claretInk, ink: C.claretInk },
} as const;

export function plateSheet(label: string, tone: keyof typeof TONES, w: number, h: number): Sheet {
  const { fill, line } = TONES[tone];
  const look: Enamel = { fill, line, chips: 2, screws: w > 210 };
  return enamelSheet(w, h, label.slice(0, 12), look);
}

/** An enamel sign that does something. `h` and `size` are as they are at the usual size of words. */
export function Plate({ label, spoken, tone = 'green', w, h = 48, size = 19, onPress, style, children }: {
  label: string;
  spoken?: string;
  tone?: keyof typeof TONES;
  w: number;
  h?: number;
  size?: number;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const { ink } = TONES[tone];
  const { grown } = useClubhouse().m;
  const tall = Math.round(h * grown);
  const pad = w > 210 ? 22 : 9;
  // Lettered to fit, as a signwriter would.
  const fits = (letters: number) => Math.min(size, ((w - pad * 2) / letters / grown - 0.9) / 0.42);
  // Large, on two lines sooner than small.
  const two = grown > 1 && label.includes(' ') && fits(label.length) < size * 0.92;
  const letters = fits(two ? Math.max(label.length * 0.6, ...label.split(' ').map((word) => word.length)) : label.length);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [{ width: w, height: tall, transform: [{ translateY: pressed ? 1.5 : 0 }] }, style]}>
      <SheetImage sheet={plateSheet(label, tone, w, tall)} />
      <View style={[styles.middle, { paddingHorizontal: pad }]}>
        {children ?? (
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={two ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.65} style={[styles.word, { color: ink, fontSize: letters, lineHeight: letters * (two ? 1.2 : 1.35) }]}>
            {label}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

/** Something smaller to do, written and underlined. */
export function Scrawl({ label, spoken, onPress, colour = C.biro, style }: { label: string; spoken?: string; onPress: () => void; colour?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.scrawl, { opacity: pressed ? 0.55 : 1 }, style]}>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.written, { color: colour, borderBottomColor: colour }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  word: { fontFamily: font.anton.regular, letterSpacing: 0.9, textTransform: 'uppercase', textAlign: 'center' },
  scrawl: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  written: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 22, borderBottomWidth: 1.2, paddingHorizontal: 3 },
});
