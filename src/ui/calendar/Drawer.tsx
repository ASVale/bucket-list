import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import { LEAF, PAGE } from './look';
import { Cross } from './Marks';
import { useOpening } from './useOpening';

/** A sheet of paper up from the foot of a phone, or in the middle of anything wider. */
export function Drawer({ title, line, name = title, open, active, wide, height, bottom, foot, onClose, onGone, children }: {
  title: string;
  line?: string;
  /** Spoken, where the title says too little by itself. */
  name?: string;
  open: boolean;
  active: boolean;
  wide: boolean;
  /** Of the window. */
  height: number;
  /** What the system takes at the foot of it. */
  bottom: number;
  foot?: ReactNode;
  onClose: () => void;
  onGone: () => void;
  children: ReactNode;
}) {
  const at = useOpening(open, onGone, [340, 220]);
  const modal = useModal(onClose, { open: open && active });
  const scrim = useAnimatedStyle(() => ({ opacity: at.get() }));
  const paper = useAnimatedStyle(() => ({
    opacity: wide ? at.get() : 1,
    transform: [{ translateY: wide ? interpolate(at.get(), [0, 1], [24, 0]) : interpolate(at.get(), [0, 1], [height * 0.8, 0]) }],
  }));
  return (
    <View {...modal} aria-label={name} pointerEvents={open ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, wide ? styles.middle : styles.low]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[styles.paper, wide && styles.card, { maxHeight: height * (wide ? 0.86 : 0.8) }, paper]}>
        <View style={styles.head}>
          <View style={styles.words}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={styles.title}>{title}</Text>
            {line ? <Text maxFontSizeMultiplier={PLAIN} style={styles.line}>{line}</Text> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => {
              haptic.tap();
              onClose();
            }}
            style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
            <Cross />
          </Pressable>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: foot ? 14 : 20 + bottom }}>{children}</ScrollView>
        {foot ? <View style={[styles.foot, { paddingBottom: 10 + bottom }]}>{foot}</View> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  low: { justifyContent: 'flex-end' },
  middle: { justifyContent: 'center', alignItems: 'center' },
  scrim: { backgroundColor: 'rgba(24,16,8,0.42)' },
  paper: { width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: LEAF.paper, boxShadow: '0px -8px 30px rgba(20,12,4,0.35)' },
  card: { width: 520, boxShadow: '0px 14px 40px rgba(20,12,4,0.4)' },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 18, paddingRight: 6, paddingTop: 8, paddingBottom: 6 },
  words: { flex: 1, minWidth: 0, paddingTop: 8 },
  title: { fontFamily: font.dmSerif.regular, fontSize: 26, lineHeight: 31, color: PAGE.ink },
  line: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: LEAF.quiet, marginTop: 2 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, paddingHorizontal: 18, paddingTop: 10, borderTopWidth: 1, borderTopColor: PAGE.rule },
});
