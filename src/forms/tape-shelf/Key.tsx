import type { ComponentType, ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { KEY_DEEP, keySheet, type KeyMetal } from './draw/furniture';

const INKS: Record<KeyMetal, string> = { steel: '#1B1B1B', black: '#E9E8E2' };

/** A chunky key that goes down when it is pressed. */
export function Key({ w: wide, h, metal, label, words, sub, icon: Icon, size = 15, children, onPress, disabled }: {
  w: number;
  h: number;
  metal: KeyMetal;
  /** Read out. */
  label: string;
  words?: string;
  sub?: string;
  icon?: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  size?: number;
  children?: ReactNode;
  onPress(): void;
  disabled?: boolean;
}) {
  const [down, setDown] = useState(false);
  const w = Math.floor(wide);
  const colour = INKS[metal];
  const tall = Math.max(44, h + KEY_DEEP);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ width: w, height: tall, justifyContent: 'center' }}>
      <View style={{ width: w, height: h + KEY_DEEP }}>
        <SheetImage sheet={keySheet(w, h, metal, down)} />
        <View pointerEvents="none" style={[styles.face, { height: h, transform: [{ translateY: down ? KEY_DEEP - 1 : 0 }] }]}>
          {children ?? (
            <>
              {Icon ? <Icon size={size * 1.35} color={colour} strokeWidth={2.1} /> : null}
              {words ? (
                <View style={styles.words}>
                  <Text maxFontSizeMultiplier={PAINTED} numberOfLines={sub ? 1 : 2} adjustsFontSizeToFit style={[styles.main, { fontSize: size, lineHeight: size * 1.12, color: colour }]}>{words}</Text>
                  {sub ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.sub, { color: colour, fontSize: size * 0.72, lineHeight: size * 0.95 }]}>{sub}</Text> : null}
                </View>
              ) : null}
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 6 },
  words: { flexShrink: 1 },
  main: { fontFamily: font.archivo.bold, letterSpacing: 0.3, textAlign: 'center' },
  sub: { fontFamily: font.archivo.medium, letterSpacing: 0.2, textAlign: 'center', opacity: 0.78 },
});
