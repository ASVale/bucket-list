import { Text, type StyleProp, type TextStyle } from 'react-native';

import { font } from '@/theme/fonts';

export { SheetImage } from '../shared/SheetImage';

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
