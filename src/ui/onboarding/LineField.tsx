import { useState, type ReactNode, type Ref } from 'react';
import { StyleSheet, Text, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, space, type } from '../tokens';

/** One ruled line to write on, with what it is for above and what came of it below. */
export function LineField({
  label,
  under,
  before,
  after,
  wrong = false,
  ref,
  style,
  ...input
}: {
  label: string;
  under?: ReactNode;
  /** Printed on the line in front of the writing, like the "@". */
  before?: ReactNode;
  after?: ReactNode;
  wrong?: boolean;
  ref?: Ref<TextInputInstance>;
} & Omit<TextInputProps, 'ref' | 'onFocus' | 'onBlur'>) {
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.line,
          focused && { borderBottomColor: colors.ink },
          wrong && { borderBottomColor: colors.margin },
        ]}>
        {before}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.faint}
          selectionColor={colors.ink}
          maxFontSizeMultiplier={PLAIN}
          {...input}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, style]}
        />
        {after}
      </View>
      <View style={styles.under}>{under}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.inter.semibold, fontSize: type.label, lineHeight: 18, color: '#5E594F' },
  line: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: colors.faint,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    padding: 0,
    fontFamily: font.inter.semibold,
    fontSize: 21,
    letterSpacing: -0.4,
    color: colors.ink,
    // The line itself darkens instead. Chrome's own outline would cover it.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  under: { minHeight: 30, paddingTop: space.sm },
});
