import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { colors } from '../tokens';
import type { DueMark } from './errandPicks';

/** A slip tucked over the corner of a list that has something on it late, or for today. It is spoken with the list's name. */
export function DueTag({ mark }: { mark: DueMark }) {
  const late = mark.kind === 'late';
  return (
    <View pointerEvents="none" style={[styles.tag, late ? styles.late : styles.today]}>
      <Svg width={12} height={12} viewBox="0 0 24 24">
        <Path
          d="M12 3A9 9 0 1 0 12.1 3M12 7.5V12.5L15.5 14.5"
          fill="none" stroke={late ? '#FFFFFF' : colors.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"
        />
      </Svg>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.text, late && styles.lateText]}>
        {mark.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    position: 'absolute',
    left: -5,
    bottom: -7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 7,
    paddingRight: 9,
    minHeight: 24,
    borderRadius: 2,
    boxShadow: '1px 3px 6px rgba(50,35,10,0.34)',
    transform: [{ rotate: '-1.5deg' }],
  },
  today: { backgroundColor: colors.highlighter },
  late: { backgroundColor: '#B8262C' },
  text: { fontFamily: font.inter.bold, fontSize: 12, lineHeight: 16, letterSpacing: -0.1, color: colors.ink },
  lateText: { color: '#FFFFFF' },
});
