import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { DeskPencil } from '../launcher/DeskPaper';
import { colors } from '../tokens';
import { useLarger } from './larger';

/**
 * "New list": a blank card with the pencil lying across it. Press it and the
 * pencil goes to write.
 */
export function NewListPencil({ wide, onPress }: { wide: boolean; onPress: () => void }) {
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const { k, big } = useLarger();
  // The words grow downwards, clear of the pencil; on the narrow card they go on two lines.
  const taller = wide ? 20 * (k - 1) : 18 * (k * (big ? 2 : 1) - 1);
  const pencil = useAnimatedStyle(() => ({
    transform: [
      { translateX: press.get() * -7 },
      { translateY: press.get() * 5 },
      { rotate: `${press.get() * -14}deg` },
    ],
  }));
  const card = useAnimatedStyle(() => ({ transform: [{ rotate: '1.5deg' }, { translateY: press.get() * 1.5 }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New list"
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 120 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 12, stiffness: 180 }))}
      onPress={onPress}
      style={{ width: wide ? 150 : 84, height: (wide ? 64 : 76) + taller }}>
      <Animated.View style={[styles.card, card]}>
        <View style={[styles.red, { top: (wide ? 40 : 52) + taller }]} />
        <Text style={[styles.text, wide ? styles.textWide : styles.textNarrow]} maxFontSizeMultiplier={PLAIN}>
          New list
        </Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.pencil, wide ? { right: -8, top: -3 } : { right: -6, top: 0 }, pencil]}>
        <DeskPencil width={wide ? 92 : 74} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...StyleSheet.absoluteFill,
    top: 6,
    backgroundColor: colors.card,
    borderRadius: 4,
    boxShadow: '2px 5px 10px rgba(40,30,10,0.3)',
  },
  red: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: colors.margin, opacity: 0.8 },
  text: { position: 'absolute', fontFamily: font.inter.bold, color: colors.ink, letterSpacing: -0.2 },
  textWide: { left: 14, bottom: 20, fontSize: 16, lineHeight: 20 },
  textNarrow: { left: 0, right: 0, textAlign: 'center', bottom: 20, fontSize: 14, lineHeight: 18 },
  pencil: { position: 'absolute', transformOrigin: 'right center' },
});
