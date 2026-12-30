import { Text, type TextProps } from 'react-native';

/** Every specimen is drawn this wide, then scaled to fit where it is mounted. */
export const DRAWN = 172;

/** Room for the tail of a handwritten last letter, which would be clipped. */
const tail = { paddingRight: 4 };

/** Lettering inside a drawing: part of the picture, so it never rescales. */
export function T({ style, ...props }: TextProps) {
  return <Text allowFontScaling={false} numberOfLines={1} {...props} style={[tail, style]} />;
}
