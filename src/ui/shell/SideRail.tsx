import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { BOTH_FROM } from '../home/look';
import { NewButton } from '../home/NewButton';
import { colors, space } from '../tokens';
import type { TabBadges, TabName } from './badges';
import { BadgeDot } from './BadgeDot';
import { useLarger } from './larger';
import { ProfileChip } from './ProfileChip';
import { TabIcon, tabLabel, TABS, type TabInfo } from './tabs';

export const RAIL = { narrow: 104, wide: 216 } as const;

/**
 * The tab bar of an iPad or a wide window, stood on its end down the left: the
 * same flat paper, with its line along the page and the dark mark on the line
 * beside the tab you are in.
 */
export function SideRail({ badges, wide, insets, front, onGo }: {
  badges: TabBadges;
  wide: boolean;
  insets: { top: number; bottom: number; left: number };
  front: TabName;
  onGo: (tab: TabInfo) => void;
}) {
  const path = usePathname();
  const { k } = useLarger();
  const width = wide ? RAIL.wide : RAIL.narrow;
  // The home page has one of its own beside the sort it is showing. Where it shows both there is only
  // this one, for a list of either. And there is no starting another while one is being made.
  const both = useWindowDimensions().width - width - insets.left >= BOTH_FROM;
  const starts = path !== '/new' && (path !== '/' || both);
  return (
    <View style={[styles.rail, { width: width + insets.left, paddingLeft: insets.left }]}>
      <Grain opacity={0.14} frequency={0.85} blendMode="srcOver" style={styles.grain} />
      <View pointerEvents="none" style={styles.line} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }}>
        <View style={{ paddingHorizontal: wide ? space.md : space.sm }}>
          <ProfileChip wide={wide} onPress={() => onGo(TABS.find(({ name }) => name === 'me')!)} />
        </View>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((tab) => (
            <Place
              key={tab.name}
              tab={tab}
              wide={wide}
              width={width}
              badge={badges[tab.name]}
              isFocused={tab.name === front}
              onPress={() => onGo(tab)}
            />
          ))}
        </View>
        <View style={styles.fill} />
        <View style={styles.foot}>
          {starts ? <NewButton scale={Math.min(k, wide ? 1.35 : 1.15)} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

function Place({
  tab,
  wide,
  width,
  badge,
  isFocused,
  onPress,
}: { tab: TabInfo; wide: boolean; width: number; badge?: number; isFocused: boolean; onPress: () => void }) {
  const reduced = useReducedMotion();
  const on = useSharedValue(isFocused ? 1 : 0);
  // As large as goes beside or under the drawing in one line.
  const usual = wide ? 16 : 12.5;
  const size = Math.max(usual, Math.min(usual * useLarger().k, (width - (wide ? 78 : 10)) / 4.6));
  useEffect(() => {
    const to = isFocused ? 1 : 0;
    on.set(reduced ? to : withSpring(to, { damping: 17, stiffness: 260 }));
  }, [isFocused, reduced, on]);
  const mark = useAnimatedStyle(() => ({ opacity: on.get() > 0.02 ? 1 : 0, transform: [{ scaleY: Math.max(0, on.get()) }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tabLabel(tab, badge)}
      aria-selected={isFocused}
      onPress={() => {
        if (!isFocused) haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.place,
        wide ? styles.placeWide : styles.placeNarrow,
        { opacity: pressed && !isFocused ? 0.6 : 1 },
      ]}>
      <Animated.View pointerEvents="none" style={[styles.mark, mark]} />
      <View>
        <TabIcon tab={tab} size={28} on={isFocused} />
        {badge ? <BadgeDot count={badge} style={styles.badge} /> : null}
      </View>
      <Text
        style={[styles.label, { fontSize: size, lineHeight: Math.round(size * 1.3) }, isFocused && styles.labelOn]}
        numberOfLines={1}
        allowFontScaling={false}>
        {tab.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: 2, backgroundColor: colors.card },
  grain: { opacity: 0.5 },
  line: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 1.5, backgroundColor: '#2B2A27' },
  fill: { flex: 1, minHeight: space.xl },
  foot: { alignItems: 'center' },
  tabs: { marginTop: space.xl, gap: space.xs },
  place: { justifyContent: 'center' },
  placeWide: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: space.md, paddingLeft: space.xl },
  placeNarrow: { minHeight: 72, alignItems: 'center', gap: 3 },
  mark: {
    position: 'absolute',
    right: 0,
    top: '50%',
    height: 40,
    marginTop: -20,
    width: 5,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 4,
    backgroundColor: colors.ink,
  },
  label: { fontFamily: font.inter.medium, color: '#4A463E' },
  labelOn: { fontFamily: font.inter.bold, color: colors.ink },
  badge: { right: -9, top: -6 },
});
