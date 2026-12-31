import { Text, type StyleProp, type TextStyle } from 'react-native';

import { font } from '@/theme/fonts';

export { SheetImage } from '../shared/SheetImage';

/** A size at which small capitals go on one line, but never less than the usual one. */
export const capsIn = (words: string, width: number, usual: number, text: number) =>
  Math.max(usual, Math.min(usual * text, width / (words.length * 0.53)));

/** Letterpress small capitals: full capitals where the words have them. */
export function SmallCaps({ children, size, style }: { children: string; size: number; style?: StyleProp<TextStyle> }) {
  return (
    <Text
      numberOfLines={1}
      allowFontScaling={false}
      style={[
        { fontFamily: font.fell.smallCaps, fontSize: size, lineHeight: size * 1.35, letterSpacing: size * 0.08 },
        style,
      ]}>
      {children}
    </Text>
  );
}
