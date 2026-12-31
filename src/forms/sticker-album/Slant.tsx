import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

export interface SlantProps extends Omit<TextProps, 'style'> {
  children: ReactNode;
  size: number;
  color: string;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Heavy slanted display type. Outfit has no italic, so the text is sheared;
 * a little padding keeps the leaning first and last letters from being cut.
 */
export function Slant({ children, size, color, style, containerStyle, ...text }: SlantProps) {
  return (
    <View style={[{ transform: [{ skewX: '-10deg' }] }, containerStyle]}>
      <Text maxFontSizeMultiplier={PAINTED}
        numberOfLines={1}
        {...text}
        style={[
          {
            fontFamily: font.outfit.extrabold,
            fontSize: size,
            lineHeight: Math.round(size * 1.2),
            letterSpacing: -size * 0.02,
            color,
            paddingHorizontal: size * 0.06,
          },
          style,
        ]}>
        {children}
      </Text>
    </View>
  );
}
