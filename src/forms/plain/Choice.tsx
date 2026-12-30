import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { Sketch } from '@/ui/sketch/Sketch';
import { colors, minTouch, space, type } from '@/ui/tokens';

import { MAX_FONT_SCALE } from './metrics';

export interface ChoiceProps {
  label: string;
  /** Shown before the label in mono: "18 to watch". */
  count?: number;
  active: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  role?: 'tab' | 'radio' | 'button';
}

/** Words you pick by running a highlighter over them. */
export function Choice({
  label,
  count,
  active,
  onPress,
  disabled = false,
  accessibilityLabel,
  role = 'radio',
}: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={
        accessibilityLabel ?? (count === undefined ? label : `${count} ${label}`)
      }
      aria-selected={role === 'radio' ? undefined : active}
      aria-checked={role === 'radio' ? active : undefined}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.press, { opacity: pressed ? 0.55 : 1 }]}>
      <View style={styles.words}>
        {active ? (
          <Sketch mark="swipe" color={colors.highlighter} seed={label.length} style={styles.swipe} />
        ) : null}
        {count === undefined ? null : (
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.count, active && styles.on, disabled && styles.off]}>
            {count}
          </Text>
        )}
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[styles.label, active && styles.on, disabled && styles.off]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.xs },
  words: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  swipe: { top: 1, bottom: 1 },
  count: { fontFamily: font.mono.medium, fontSize: type.label, color: colors.pencil },
  label: { fontFamily: font.inter.medium, fontSize: type.label, color: colors.pencil },
  on: { color: colors.ink },
  off: { textDecorationLine: 'line-through' },
});
