import { useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ListViewLink } from '@/forms/contract';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { useWordSize } from '../sketch/useWordSize';
import { colors, minTouch } from '../tokens';

/** Height of the row the tabs stand in. */
export const TABS_HEIGHT = minTouch;
/** How far each tab tucks under its neighbour. */
const OVERLAP = 9;

/** The card each view is written on, as seen on its tab when it is behind. */
export const CARD: Record<ListViewLink['id'], string> = {
  list: '#E9E3D4',
  map: '#CBDDE4',
  timeline: '#F0E0A0',
  stats: '#CFDFCB',
  settings: '#E8CFC9',
};

interface ViewTabsProps {
  views: ListViewLink[];
  current: ListViewLink['id'];
}

/**
 * The views of a list as divider cards filed one behind another: the one you
 * are looking at is at the front, and the others show only their tabs.
 */
export function ViewTabs({ views, current }: ViewTabsProps) {
  const { size, width } = useLayout();
  const at = views.findIndex((view) => view.id === current);
  const { large } = useWordSize();
  const scroller = useRef<ScrollViewInstance>(null);
  const tabs = views.map((view, index) => (
    <Tab
      key={view.id}
      view={view}
      front={index === at}
      depth={Math.abs(index - at)}
      withIcon={size !== 'compact'}
      // On the narrowest phones the cog says it alone.
      withLabel={size !== 'compact' || view.id !== 'settings'}
      tight={width < 360}
      onPlaced={index === at && large ? (x) => scroller.current?.scrollTo({ x: Math.max(0, x - 40), animated: false }) : undefined}
    />
  ));
  if (!large) {
    return (
      <View style={styles.row} accessibilityRole="tablist">
        {tabs}
      </View>
    );
  }
  // In big words they may not all fit across, so the drawer slides.
  return (
    <ScrollView
      ref={scroller}
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.sideways}
      contentContainerStyle={styles.slid}>
      {tabs}
    </ScrollView>
  );
}

interface TabProps {
  view: ListViewLink;
  front: boolean;
  depth: number;
  withIcon: boolean;
  withLabel: boolean;
  tight: boolean;
  /** Told how far along it stands. */
  onPlaced?: (x: number) => void;
}

function Tab({ view, front, depth, withIcon, withLabel, tight, onPlaced }: TabProps) {
  const [width, setWidth] = useState(0);
  const Icon = view.icon;
  // Cards further back stand a little lower.
  const top = front ? 4 : Math.min(8 + depth, 11);
  const slant = 9;
  const height = TABS_HEIGHT + 1;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={view.label}
      aria-selected={front}
      onPress={() => {
        if (front) return;
        haptic.tap();
        view.onPress();
      }}
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
        onPlaced?.(event.nativeEvent.layout.x);
      }}
      style={({ pressed }) => [
        styles.tab,
        { zIndex: 10 - depth, paddingTop: top, paddingHorizontal: tight ? 13 : 17 },
        pressed && !front && styles.pressed,
      ]}>
      {width > 0 ? (
        <Svg width={width} height={height} style={styles.shape}>
          <Path
            d={
              `M0 ${height}L${slant - 2} ${top + 6}Q${slant - 1} ${top} ${slant + 6} ${top}` +
              `H${width - slant - 6}Q${width - slant + 1} ${top} ${width - slant + 2} ${top + 6}L${width} ${height}`
            }
            fill={front ? colors.paper : CARD[view.id]}
            stroke={colors.pencil}
            strokeOpacity={front ? 0.55 : 0.4}
            strokeWidth={1}
          />
        </Svg>
      ) : null}
      {withIcon || !withLabel ? (
        <View>
          <Icon size={withLabel ? 17 : 19} color={colors.ink} strokeWidth={front ? 2.2 : 1.8} />
        </View>
      ) : null}
      {withLabel ? (
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={PLAIN}
          style={[styles.label, front && styles.labelFront]}>
          {view.label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { height: TABS_HEIGHT, flexDirection: 'row', paddingLeft: 6, zIndex: 2 },
  // A point taller, for the front tab to run into its card.
  sideways: { flexGrow: 0, flexShrink: 0, height: TABS_HEIGHT + 1, marginBottom: -1, zIndex: 2 },
  slid: { paddingLeft: 6, paddingRight: OVERLAP + 6 },
  tab: {
    height: TABS_HEIGHT,
    minWidth: minTouch + OVERLAP,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginRight: -OVERLAP,
  },
  pressed: { transform: [{ translateY: -2 }] },
  shape: { position: 'absolute', left: 0, top: 0 },
  label: { fontFamily: font.inter.medium, fontSize: 13, color: colors.ink },
  labelFront: { fontFamily: font.inter.bold },
});
