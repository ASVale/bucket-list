import { Pressable, StyleSheet, Text } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';

export interface ChipProps {
  label: string;
  on: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}

/** A word you choose by running the highlighter over it. */
export function Chip({ label, on, onPress, accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={on}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.55 : 1 }]}>
      {on ? (
        <Sketch mark="swipe" color={colors.highlighter} seed={label.length} style={styles.swipe} />
      ) : null}
      <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.sm },
  swipe: { top: 9, bottom: 9 },
  text: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink },
});
