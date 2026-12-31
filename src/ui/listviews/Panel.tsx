import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space, type } from '../tokens';

interface PanelProps {
  title: string;
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A sheet of paper laid over the view: up from the foot of a phone, a card in
 * the middle of anything wider.
 */
export function Panel({ title, closeLabel = 'Done', onClose, children }: PanelProps) {
  const { size, height } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const card = size !== 'compact';
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.room, card && styles.roomCard]}>
        <Animated.View entering={reduced ? undefined : FadeIn.duration(180)} style={styles.shade}>
          <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        </Animated.View>
        <Animated.View
          entering={reduced ? undefined : SlideInDown.duration(280)}
          onAccessibilityEscape={onClose}
          style={[
            styles.sheet,
            card ? styles.card : { paddingBottom: insets.bottom },
            { maxHeight: card ? height * 0.84 : height - insets.top - 28 },
          ]}>
          <View style={styles.head}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={() => {
                haptic.tap();
                onClose();
              }}
              style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
              <Sketch mark="box" color={colors.pencil} strokeWidth={1.2} seed={8} style={styles.closeBox} />
              <Text maxFontSizeMultiplier={PLAIN} style={styles.closeText}>{closeLabel}</Text>
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  room: { flex: 1, justifyContent: 'flex-end' },
  roomCard: { justifyContent: 'center', alignItems: 'center' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(43,36,22,0.42)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    overflow: 'hidden',
    boxShadow: '0 -8px 30px rgba(43,36,22,0.28)',
  },
  card: { width: 480, borderRadius: 6 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  title: { flex: 1, fontFamily: font.inter.bold, fontSize: type.heading, lineHeight: 26, color: colors.ink },
  close: { minHeight: minTouch, minWidth: 68, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  closeBox: { top: 5, bottom: 5 },
  closeText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
});
