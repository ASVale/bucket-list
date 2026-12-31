import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { colors, space } from '../tokens';

export interface PaperSlipProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** A small drawing pinned at the top. */
  picture?: ReactNode;
  children: ReactNode;
}

/**
 * A slip of paper laid over whatever you were doing: at the foot of a phone,
 * in the middle of an iPad. Tapping outside it, or back, puts it away.
 */
export function PaperSlip({ visible, onClose, title, picture, children }: PaperSlipProps) {
  const insets = useSafeAreaInsets();
  const { size, height } = useLayout();
  const reduced = useReducedMotion();
  const low = size === 'compact';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.over, { justifyContent: low ? 'flex-end' : 'center', paddingBottom: low ? insets.bottom + 12 : 0 }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Put this slip away"
          onPress={onClose}
        />
        <Animated.View
          entering={reduced ? undefined : FadeInDown.duration(220)}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[styles.slip, { maxHeight: height - insets.top - 40 }]}>
          <ScrollView bounces={false} contentContainerStyle={styles.inner}>
            {picture ? <View style={styles.picture}>{picture}</View> : null}
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function SlipText({ children }: { children: ReactNode }) {
  return <Text style={styles.text}>{children}</Text>;
}

const styles = StyleSheet.create({
  over: { flex: 1, backgroundColor: 'rgba(38,32,20,0.5)', alignItems: 'center', paddingHorizontal: 12 },
  slip: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.card,
    borderRadius: 3,
    borderTopWidth: 4,
    borderTopColor: colors.highlighter,
    boxShadow: '2px 10px 30px rgba(30,22,8,0.35)',
  },
  inner: { padding: space.xl, paddingBottom: space.lg },
  picture: { alignItems: 'center', marginBottom: space.xl },
  title: { fontFamily: font.inter.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: colors.ink, marginTop: space.sm },
});
