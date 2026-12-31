import { Pressable, StyleSheet, Text } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { LIST_SORTS } from '../listSorts';
import { colors, minTouch } from '../tokens';
import type { HomeTab } from './homeStore';
import { Icon } from './Icon';
import { UNEVEN } from './look';
import { startList } from './startList';

/** "+ New": a list of the sort that is being looked at, or of any sort where none is. On a very narrow screen only the plus. */
export function NewButton({ tab, scale = 1, small = false }: { tab?: HomeTab; scale?: number; small?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tab ? `New list, ${LIST_SORTS[tab].one.toLowerCase()}` : 'New list'}
      onPress={() => {
        haptic.tap();
        startList(tab);
      }}
      style={({ pressed }) => [styles.button, small && styles.small, { minHeight: minTouch * Math.min(scale, 1.4) }, pressed && styles.pressed]}>
      <Icon name="plus" size={14 * scale} colour={colors.card} weight={3.4} />
      {small ? null : <Text allowFontScaling={false} style={[styles.text, { fontSize: 15.5 * scale, lineHeight: 21 * scale }]}>New</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13, backgroundColor: colors.ink, ...UNEVEN },
  small: { width: minTouch, paddingHorizontal: 0 },
  pressed: { transform: [{ translateY: 1.5 }, { scale: 0.98 }] },
  text: { fontFamily: font.inter.semibold, color: colors.card },
});
