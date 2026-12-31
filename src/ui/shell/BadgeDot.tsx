import { StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { colors } from '../tokens';

/** A little red sticker with a number on it. The tab's label says it aloud. */
export function BadgeDot({ count, style }: { count: number; style?: StyleProp<ViewStyle> }) {
  const k = grown(useWindowDimensions().fontScale, PAINTED);
  return (
    <View pointerEvents="none" style={[styles.dot, { minWidth: 18 * k, height: 18 * k }, style]} aria-hidden>
      <Text style={styles.text} maxFontSizeMultiplier={PAINTED}>
        {count > 9 ? '9+' : count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    borderRadius: 13,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C93A3F',
    borderWidth: 1.5,
    borderColor: colors.card,
    transform: [{ rotate: '-6deg' }],
  },
  text: { fontFamily: font.inter.bold, fontSize: 10, lineHeight: 13, color: '#FFFFFF' },
});
