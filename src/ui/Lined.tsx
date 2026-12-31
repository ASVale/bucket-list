import { Text, useWindowDimensions, type TextProps } from 'react-native';

import { grown, PLAIN } from './a11y/textScale';

/**
 * Words held to so many lines at the usual size, and allowed as many more as they
 * have grown, so that nothing which was whole is cut off for somebody with larger text.
 */
export function Lined({ numberOfLines, ...props }: TextProps) {
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  return <Text maxFontSizeMultiplier={PLAIN} {...props} numberOfLines={numberOfLines && Math.ceil(numberOfLines * big)} />;
}
