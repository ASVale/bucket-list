import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';

import { colors, minTouch, space, type } from '../tokens';
import { Sketch } from './Sketch';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Spoken instead of the label where the label alone is ambiguous. */
  accessibilityLabel?: string;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** The main action: a slab of ink with slightly uneven edges. */
export function InkButton({ label, onPress, accessibilityLabel, icon, style }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={(event) => {
        opens(event);
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { transform: [{ translateY: pressed ? 2 : 0 }, { scale: pressed ? 0.985 : 1 }] },
        style,
      ]}>
      <Sketch mark="slab" color={colors.ink} seed={label.length} />
      {/* In a box of its own, or the web paints the slab over it. */}
      {icon ? <View>{icon}</View> : null}
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.label, { color: colors.card }]}>{label}</Text>
    </Pressable>
  );
}

/** A secondary action: a box pencilled round the words. */
export function PencilButton({
  label,
  onPress,
  accessibilityLabel,
  disabled = false,
  icon,
  style,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={(event) => {
        opens(event);
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? colors.paper : 'transparent' },
        style,
      ]}>
      <Sketch
        mark="box"
        color={disabled ? colors.faint : colors.ink}
        seed={label.length + 3}
        dashed={disabled}
      />
      {icon}
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.label, disabled && { color: colors.pencil }]}>{label}</Text>
    </Pressable>
  );
}

/** A quiet action: underlined words, red line under anything that removes. */
export function TextButton({
  label,
  onPress,
  accessibilityLabel,
  destructive = false,
  style,
}: ButtonProps & { destructive?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={(event) => {
        opens(event);
        haptic.tap();
        onPress();
      }}
      // "Back" is narrower than a finger.
      hitSlop={{ left: 6, right: 6 }}
      style={({ pressed }) => [styles.text, { opacity: pressed ? 0.55 : 1 }, style]}>
      <View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.textLabel}>{label}</Text>
        <View
          style={{
            height: destructive ? 2 : 1,
            marginTop: 1,
            backgroundColor: destructive ? colors.margin : colors.faint,
          }}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  label: {
    fontFamily: font.inter.semibold,
    fontSize: type.body,
    color: colors.ink,
    textAlign: 'center',
    flexShrink: 1,
  },
  text: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
  textLabel: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink },
});
