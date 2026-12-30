import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { font } from '@/theme/fonts';

import { colors } from '../tokens';

/** A little red sticker with a number on it. The tab's label says it aloud. */
export function BadgeDot({ count, style }: { count: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[styles.dot, style]} aria-hidden>
      <Text style={styles.text} allowFontScaling={false}>
        {count > 9 ? '9+' : count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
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
