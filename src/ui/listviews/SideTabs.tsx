import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ListViewLink } from '@/forms/contract';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { fitted, useWordSize } from '../sketch/useWordSize';
import { colors, minTouch } from '../tokens';
import { CARD } from './ViewTabs';

/** How far each tab tucks under the one above. */
const OVERLAP = 6;

interface SideTabsProps {
  views: ListViewLink[];
  /** The room they stick out into. */
  width: number;
  /** Out of the right-hand edge of the page, or in from the edge of the screen. */
  from: 'page' | 'screen';
}

/**
 * The other views of a list, on a wide window: the same divider cards as
 * `ViewTabs`, filed behind the open form with their tabs out at its side.
 */
export function SideTabs({ views, width, from }: SideTabsProps) {
  const { scale, large } = useWordSize();
  const wide = width >= 130;
  const across = wide ? 126 : Math.min(76, width - 6);
  const height = wide ? minTouch + 4 : 62;
  const tab = `M0 1H${across - 12}Q${across - 3} 1 ${across - 3} 10V${height - 10}Q${across - 3} ${height - 1} ${across - 12} ${height - 1}H0`;
  return (
    <View style={[styles.stack, { width: across }]} role="navigation" aria-label="Other views of this list">
      {views.map((view, index) => {
        const Icon = view.icon;
        return (
          <Pressable
            key={view.id}
            accessibilityRole="button"
            accessibilityLabel={view.id === 'list' ? 'Plain list' : view.label}
            onPress={() => {
              haptic.tap();
              view.onPress();
            }}
            style={({ pressed }) => [
              { width: across, height, marginBottom: -OVERLAP, zIndex: views.length - index },
              pressed && { transform: [{ translateX: from === 'page' ? 4 : -4 }] },
            ]}>
            <Svg width={across} height={height} style={[styles.card, from === 'screen' && styles.mirrored]}>
              <Path d={tab} transform="translate(1 2.5)" fill="#1E1204" fillOpacity={0.22} />
              <Path d={tab} fill={CARD[view.id]} stroke={colors.pencil} strokeOpacity={0.45} strokeWidth={1} />
            </Svg>
            <View style={[wide ? styles.row : styles.column, from === 'screen' && wide && styles.inwards, large && styles.tight]}>
              {/* Big words need its room, and may still have to stop short of twice the size. */}
              {large && wide ? null : <Icon size={wide ? 18 : 20} color={colors.ink} strokeWidth={1.9} />}
              <Text numberOfLines={1} maxFontSizeMultiplier={fitted(view.label, wide ? 14 : 12, across - 16, scale)} style={[styles.label, !wide && styles.small]}>
                {view.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { zIndex: 1 },
  card: { position: 'absolute', left: 0, top: 0 },
  mirrored: { transform: [{ scaleX: -1 }] },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 16, paddingBottom: 2 },
  inwards: { paddingLeft: 20 },
  tight: { paddingLeft: 8, paddingRight: 8 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  small: { fontSize: 12 },
});
