import { useState, type Ref } from 'react';
import { StyleSheet, TextInput, type StyleProp, type TextInputInstance, type TextInputProps, type TextStyle } from 'react-native';

import { PLAIN } from '../a11y/textScale';
import { colors } from '../tokens';

export interface PencilFieldProps extends TextInputProps {
  ref?: Ref<TextInputInstance>;
  /** How it looks while being written in, if not as below. */
  focusStyle?: StyleProp<TextStyle>;
}

/**
 * Somewhere to write. A browser rings a field in black when it is used; here the
 * line it stands on is inked in and gone over with highlighter instead.
 */
export function PencilField({ style, focusStyle = styles.writing, onFocus, onBlur, ...input }: PencilFieldProps) {
  const [writing, setWriting] = useState(false);
  return (
    <TextInput
      maxFontSizeMultiplier={PLAIN}
      {...input}
      onFocus={(event) => {
        setWriting(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setWriting(false);
        onBlur?.(event);
      }}
      style={[style, styles.unringed, writing && focusStyle]}
    />
  );
}

const styles = StyleSheet.create({
  // Both are needed: a width of nothing alone leaves Chrome's own ring.
  unringed: { outlineStyle: 'solid', outlineWidth: 0 },
  writing: { boxShadow: `inset 0px -2px 0px ${colors.ink}, inset 0px -7px 0px ${colors.highlighter}` },
});
