import { Text, type TextProps } from 'react-native';

import { PAINTED } from '@/ui/a11y/textScale';

export { SheetImage as Paper } from '../shared/SheetImage';

/**
 * Text printed on an object. On the paper it is set at the size it is to have,
 * the larger text of the device already worked in (`FoyerLayout.text`), because
 * it has to be fitted. What is on the signs and the machine `grows` by itself.
 */
export function Print({ grows = false, ...props }: TextProps & { grows?: boolean }) {
  return <Text {...(grows ? { maxFontSizeMultiplier: PAINTED } : { allowFontScaling: false })} {...props} />;
}
