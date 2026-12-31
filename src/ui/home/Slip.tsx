import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger } from '../shell/larger';
import { colors, minTouch } from '../tokens';
import { UNEVEN } from './look';

/** Long enough to read it, find the button and press it. */
const STAYS_MS = 6000;

export interface SlipWords {
  /** A new one each time, so that the next has its own six seconds. */
  key: number;
  title: string;
  line: string;
  undo: () => void;
}

let serial = 0;
export const slipKey = () => ++serial;

/** What has just been done, with a way to take it back. */
export function Slip({ words, bottom, onGone }: { words: SlipWords; bottom: number; onGone: (key: number) => void }) {
  const reduced = useReducedMotion();
  const { lines } = useLarger();
  const { key, title, line, undo } = words;
  const live = useLive(`${title}. ${line}`);
  useEffect(() => {
    const timer = setTimeout(() => onGone(key), STAYS_MS);
    return () => clearTimeout(timer);
  }, [key, onGone]);
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(220)}
      exiting={reduced ? undefined : FadeOut.duration(150)}
      style={[styles.slip, { bottom }]}>
      <View style={styles.words} {...live}>
        <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(1)} style={styles.title}>{title}</Text>
        <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(1)} style={styles.line}>{line}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Undo: ${title}`}
        onPress={() => {
          haptic.warned();
          undo();
          onGone(key);
        }}
        style={({ pressed }) => [styles.undo, { opacity: pressed ? 0.6 : 1 }]}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.undoText}>Undo</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slip: {
    position: 'absolute',
    left: 14,
    right: 14,
    maxWidth: 440,
    marginHorizontal: 'auto',
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 8,
    backgroundColor: '#22211E',
    ...UNEVEN,
    boxShadow: '0px 12px 30px rgba(30,20,5,0.4)',
  },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.bold, fontSize: 15, lineHeight: 20, color: '#FFFFFF' },
  line: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 20, color: '#D9D4C8' },
  undo: { minHeight: minTouch, minWidth: minTouch, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontFamily: font.inter.bold, fontSize: 15, lineHeight: 20, color: colors.highlighter },
});
