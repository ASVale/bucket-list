import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View, type HostInstance } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { colors } from '../tokens';
import type { TabBadges } from './badges';
import { BadgeDot } from './BadgeDot';
import { TabIcon, tabLabel, TABS, type TabInfo } from './tabs';

/** How far the front tab is pulled up out of the box. */
const LIFT = 9;
const TAB = 56;
/** The lip of the box, in front of the cards. */
const LIP = 7;
/** How far the bar reaches up over the foot of the screen above it. */
export const TAB_BAR_OVERLAP = LIFT + 5;
/** Height above the bottom safe area, overlap included. */
export const TAB_BAR_HEIGHT = TAB + LIFT + LIP + 5;

/** A divider card's tab: sloping shoulders, going down into the box. */
function tabPath(w: number, h: number): string {
  const s = 9;
  return `M0 ${h}Q3 ${h} 4 ${h - 6}L${s} 7Q${s + 1.5} 1 ${s + 8} 1H${w - s - 8}Q${w - s - 1.5} 1 ${w - s} 7L${w - 4} ${h - 6}Q${w - 3} ${h} ${w} ${h}Z`;
}

/**
 * The phone's tab bar: four divider cards standing in a card-index box. The one
 * you are looking at is pulled up, and its drawing is highlighted.
 */
export function TabBar({ badges, width, bottom }: { badges: TabBadges; width: number; bottom: number }) {
  const inner = Math.min(width, 520);
  // Neighbours overlap a little, as cards in a box do.
  const tabW = (inner - 12) / TABS.length + 6;
  return (
    <View pointerEvents="box-none" style={[styles.bar, { height: TAB_BAR_HEIGHT + bottom }]}>
      <View style={[styles.box, { height: TAB - 8 + LIP + bottom }]} />
      <View style={[styles.row, { width: inner }]} accessibilityRole="tablist">
        {TABS.map((tab, index) => (
          <TabTrigger key={tab.name} name={tab.name} asChild>
            <Divider tab={tab} width={tabW} badge={badges[tab.name]} first={index === 0} />
          </TabTrigger>
        ))}
      </View>
      <View pointerEvents="none" style={[styles.lip, { height: LIP + bottom }]} />
    </View>
  );
}

function Divider({
  tab,
  width,
  badge,
  first,
  isFocused = false,
  onPress,
  onLongPress,
  ref,
}: TabTriggerSlotProps & { tab: TabInfo; width: number; badge?: number; first: boolean }) {
  const reduced = useReducedMotion();
  const up = useSharedValue(isFocused ? 1 : 0);
  useEffect(() => {
    const to = isFocused ? 1 : 0;
    up.set(reduced ? to : withSpring(to, { damping: 15, stiffness: 210 }));
  }, [isFocused, reduced, up]);
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.get()) * LIFT }] }));
  const height = TAB + LIFT;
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
      style={({ pressed }) => ({
        width,
        height,
        marginLeft: first ? 0 : -6,
        zIndex: isFocused ? 2 : 1,
        opacity: pressed && !isFocused ? 0.8 : 1,
      })}>
      <Animated.View style={[styles.tab, lifted]}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path d={tabPath(width, height)} fill="#3C2814" opacity={isFocused ? 0.16 : 0.08} transform="translate(0 -1.6)" />
          <Path d={tabPath(width, height)} fill={tab.tint} />
          {isFocused ? null : <Path d={tabPath(width, height)} fill="#5B4A2A" opacity={0.1} />}
        </Svg>
        {/* In a View, or the web paints it under the card. */}
        <View>
          <TabIcon tab={tab} size={23} on={isFocused} />
        </View>
        <Text
          style={[styles.label, isFocused && styles.labelOn]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.25}>
          {tab.label}
        </Text>
        {badge ? <BadgeDot count={badge} style={{ left: width / 2 + 8, top: 4 }} /> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  // The inside of the box, seen between the cards.
  box: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#8D7A5B',
    borderTopWidth: 1.5,
    borderTopColor: '#6F5E42',
    boxShadow: '0px -3px 10px rgba(50,36,12,0.2)',
  },
  row: { flexDirection: 'row', paddingLeft: 6, marginTop: 5 },
  tab: { flex: 1, alignItems: 'center', paddingTop: 6 },
  label: { fontFamily: font.inter.medium, fontSize: 11.5, lineHeight: 15, color: '#3B362C', marginTop: 1 },
  labelOn: { fontFamily: font.inter.bold, color: colors.ink },
  // The front of the box.
  lip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3,
    backgroundColor: '#C8B48C',
    borderTopWidth: 1.5,
    borderTopColor: '#E2D2AE',
    boxShadow: '0px -2px 4px rgba(50,36,12,0.22)',
  },
});
