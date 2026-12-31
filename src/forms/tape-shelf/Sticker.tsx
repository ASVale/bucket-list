import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { stickerSheet } from './draw/furniture';

export const stickerHeight = (grown: number) => Math.round(46 * grown);

/** One of the stickers on a tape's card: something that can be done with it. */
export function Sticker({ w: wide, accent, solid = false, words, sub, label, tilt = 0, onPress }: {
  w: number;
  accent: string;
  solid?: boolean;
  words: string;
  sub?: string;
  /** Read out. */
  label: string;
  tilt?: number;
  onPress(): void;
}) {
  const [down, setDown] = useState(false);
  const w = Math.floor(wide);
  const grown = useGrown();
  const h = stickerHeight(grown);
  const colour = solid ? '#FFF6E6' : '#2B251C';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ width: w, height: h, transform: [{ rotate: `${tilt}deg` }] }}>
      <SheetImage sheet={stickerSheet(w, h, accent, solid, down)} first />
      <View pointerEvents="none" style={[styles.face, solid ? null : styles.under]}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit style={[styles.words, w < 130 ? styles.tight : null, { color: colour }]}>{words}</Text>
        {sub ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={grown > 1} style={[styles.sub, { color: colour }]}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  under: { paddingTop: 5 },
  words: { fontFamily: font.archivo.bold, fontSize: 15, lineHeight: 17, letterSpacing: 0.25, textAlign: 'center' },
  tight: { fontSize: 13, letterSpacing: 0 },
  sub: { fontFamily: font.archivo.medium, fontSize: 11, lineHeight: 13, letterSpacing: 0.2, textAlign: 'center' },
});
