import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/forms/shared/haptics';

import { useLayout } from '../layout';
import { colors } from '../tokens';

export const BAR = 48;

/** The way out, clear of the leather corners on an iPad. */
export function BackBar({ label, onPress, children }: { label: string; onPress: () => void; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const regular = useLayout().size === 'regular';
  return (
    <View style={[styles.bar, { marginTop: insets.top + (regular ? 24 : 0) }, regular && styles.wide]}>
      <BackButton label={label} onPress={onPress} />
      {children}
    </View>
  );
}

export function BackButton({ label, onPress, color = colors.ink, style }: {
  label: string;
  onPress: () => void;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.5 : 1 }, style]}>
      <IconChevronLeft size={24} color={color} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { minHeight: BAR, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  wide: { paddingHorizontal: 100 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
