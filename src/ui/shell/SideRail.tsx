import { useRouter } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import type { TabBadges } from './badges';
import { BadgeDot } from './BadgeDot';
import { useLarger } from './larger';
import { NewListPencil } from './NewListPencil';
import { ProfileChip } from './ProfileChip';
import { TabIcon, tabLabel, TABS, type TabInfo } from './tabs';

/** How far a divider sticks out over the page. */
const OUT = 14;
export const RAIL = { narrow: 104, wide: 216 } as const;
const COVER = '#33475B';

/**
 * On an iPad the tabs are the dividers of a ring binder: its cloth cover runs
 * down the left, the rings hold the page, and the divider you are at is turned
 * to the front.
 */
export function SideRail({ badges, wide, insets }: {
  badges: TabBadges;
  wide: boolean;
  insets: { top: number; bottom: number; left: number };
}) {
  const router = useRouter();
  const width = wide ? RAIL.wide : RAIL.narrow;
  return (
    <View style={[styles.rail, { width: width + insets.left, paddingLeft: insets.left }]}>
      <Weave />
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + space.lg,
          paddingBottom: insets.bottom + space.lg,
          width: width + OUT,
        }}>
        <View style={{ width: width - 10, paddingHorizontal: wide ? space.md : space.sm }}>
          <ProfileChip wide={wide} />
        </View>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} asChild>
              <Divider tab={tab} wide={wide} width={width} badge={badges[tab.name]} />
            </TabTrigger>
          ))}
        </View>
        <View style={styles.fill} />
        <View style={{ width: width - 10, alignItems: 'center' }}>
          <NewListPencil wide={wide} onPress={() => router.push('/new')} />
        </View>
      </ScrollView>
      <Rings />
    </View>
  );
}

/** Book cloth: a fine cross-hatch and a stitched edge. */
function Weave() {
  return (
    <View pointerEvents="none" style={styles.weave}>
      <View style={styles.stitch} />
    </View>
  );
}

/** Three steel rings joining the cover to the page. */
function Rings() {
  return (
    <View pointerEvents="none" style={styles.rings}>
      {[0, 1, 2].map((ring) => (
        <Svg key={ring} width={34} height={26}>
          <Path d="M5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M23 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0" fill="#26323E" opacity={0.5} />
          <Path d="M8.5 13Q9 4 17 4T26.5 13" fill="none" stroke="#6E7479" strokeWidth={5} strokeLinecap="round" />
          <Path d="M8.5 13Q9 4 17 4T26.5 13" fill="none" stroke="#DADDDF" strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      ))}
    </View>
  );
}

function Divider({
  tab,
  wide,
  width,
  badge,
  isFocused = false,
  onPress,
  onLongPress,
  ref,
}: TabTriggerSlotProps & { tab: TabInfo; wide: boolean; width: number; badge?: number }) {
  const reduced = useReducedMotion();
  const out = useSharedValue(isFocused ? 1 : 0);
  // As large as goes on the divider in one line.
  const usual = wide ? 16 : 12.5;
  const size = Math.max(usual, Math.min(usual * useLarger().k, (width - (wide ? 64 : 6)) / 4.6));
  useEffect(() => {
    const to = isFocused ? 1 : 0;
    out.set(reduced ? to : withSpring(to, { damping: 15, stiffness: 200 }));
  }, [isFocused, reduced, out]);
  const slid = useAnimatedStyle(() => ({ transform: [{ translateX: (out.get() - 1) * OUT }] }));
  return (
    <Pressable
      ref={ref as Ref<HostInstance>}
      accessibilityRole="tab"
      accessibilityLabel={tabLabel(tab, badge)}
      aria-selected={isFocused}
      onLongPress={onLongPress}
      onPress={(event) => {
        if (!isFocused) haptic.tap();
        onPress?.(event);
      }}
      style={({ pressed }) => ({ opacity: pressed && !isFocused ? 0.82 : 1, zIndex: isFocused ? 2 : 1 })}>
      <Animated.View
        style={[
          styles.divider,
          { width: width + OUT, backgroundColor: tab.tint, minHeight: wide ? 56 : 72 },
          wide ? styles.dividerWide : styles.dividerNarrow,
          isFocused && styles.dividerOn,
          slid,
        ]}>
        <View>
          <TabIcon tab={tab} size={wide ? 26 : 28} on={isFocused} />
          {badge ? <BadgeDot count={badge} style={styles.badge} /> : null}
        </View>
        <Text
          style={[styles.label, { fontSize: size, lineHeight: Math.round(size * 1.3) }, isFocused && styles.labelOn]}
          numberOfLines={1}
          allowFontScaling={false}>
          {tab.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { zIndex: 2, backgroundColor: COVER, boxShadow: '4px 0px 14px rgba(30,24,10,0.28)' },
  weave: { ...StyleSheet.absoluteFill, borderRightWidth: 8, borderRightColor: '#2A3B4C' },
  stitch: {
    position: 'absolute',
    right: 5,
    top: 0,
    bottom: 0,
    borderLeftWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#7E93A6',
    opacity: 0.6,
  },
  // Lets the dividers reach out over the page.
  scroll: { overflow: 'visible', flex: 1, marginRight: -OUT },
  fill: { flex: 1, minHeight: space.xl },
  tabs: { marginTop: space.xl, gap: 7 },
  divider: { borderTopRightRadius: 13, borderBottomRightRadius: 13, boxShadow: '1px 2px 5px rgba(20,16,6,0.28)' },
  dividerOn: { boxShadow: '2px 4px 9px rgba(20,16,6,0.36)' },
  dividerWide: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: 18 + OUT },
  dividerNarrow: { alignItems: 'center', justifyContent: 'center', gap: 3, paddingLeft: OUT },
  label: { fontFamily: font.inter.medium, color: '#3B362C' },
  labelOn: { fontFamily: font.inter.bold, color: colors.ink },
  badge: { right: -9, top: -6 },
  rings: {
    position: 'absolute',
    right: -21,
    top: 0,
    bottom: 0,
    justifyContent: 'space-between',
    paddingVertical: '9%',
  },
});
