import { Text, type TextProps } from 'react-native';

export { SheetImage as Paper } from '../shared/SheetImage';

/**
 * Text printed on an object. It does not grow with the system text size: the
 * ticket is a fixed size, and every title opens to a sheet that does scale.
 */
export function Print(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}
