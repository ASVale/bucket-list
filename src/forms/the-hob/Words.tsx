import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { font } from '@/theme/fonts';

/** Which hand or press each thing in the kitchen was lettered by. */
export const face = {
  /** Printed on the wall and in the list: names of dishes. */
  name: font.fraunces.semibold,
  title: font.fraunces.semiboldItalic,
  /** Fired into enamel. */
  sign: font.sofia.bold,
  small: font.sofia.semibold,
  figure: font.jost.semibold,
  /** Felt-tip on masking tape. */
  pen: font.gochi.regular,
  /** Pencil on a jar's label. */
  label: font.patrick.regular,
  match: font.anton.regular,
} as const;

export interface LetterProps extends TextProps {
  as: keyof typeof face;
  size: number;
  colour: string;
  /** Of the size. */
  leading?: number;
  /** Letter-spacing, in hundredths of the size. */
  track?: number;
  caps?: boolean;
  align?: TextStyle['textAlign'];
}

/** Sizes are laid out with the reader's own setting in them already (`grow`), so they do not grow twice. */
export function Letter({ as, size, colour, leading = 1.18, track = 0, caps, align, style, ...rest }: LetterProps) {
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[
        styles.plain,
        {
          fontFamily: face[as], fontSize: size, lineHeight: Math.round(size * leading), color: colour, letterSpacing: (size * track) / 100,
          textTransform: caps ? 'uppercase' : undefined, textAlign: align,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({ plain: { includeFontPadding: false } });
