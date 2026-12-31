import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { colors, space } from '../tokens';
import type { TabBadges, TabName } from './badges';
import { BadgeDot } from './BadgeDot';
import { TabIcon, tabLabel, TABS, type TabInfo } from './tabs';

const PLACE = 56;
/** Under the words, where there is no home indicator to keep clear of. */
const FOOT = 6;
/** Height above the bottom safe area, at the usual text size. */
export const TAB_BAR_HEIGHT = PLACE + FOOT;

const LABEL = { size: 11.5, leading: 15 } as const;
/** Kept clear at the two ends of a word, both together. */
const APART = 10;

/**
 * The four places for a text size. They are all as wide as each other until a word
 * no longer goes in its place; then each has what its own word needs, and a share
 * of what is left. Only on the narrowest phones is the lettering held back at all.
 */
export function tabPlaces(inner: number, fontScale: number): { size: number; widths: number[] } {
  const even = inner / TABS.length;
  const ems = TABS.reduce((sum, tab) => sum + tab.ems, 0);
  const size = Math.min(LABEL.size * grown(fontScale, PLAIN), Math.max(LABEL.size, (inner - APART * TABS.length) / ems));
  const needs = TABS.map((tab) => tab.ems * size + APART);
  if (needs.every((need) => need <= even)) return { size, widths: TABS.map(() => even) };
  const spare = (inner - needs.reduce((sum, need) => sum + need, 0)) / TABS.length;
  return { size, widths: needs.map((need) => need + spare) };
}

const inBar = (width: number) => Math.min(width - space.sm * 2, 520);
/** How much taller the bar is than at the usual text size. */
const taller = (size: number) => Math.round((size / LABEL.size - 1) * LABEL.leading);

/** `TAB_BAR_HEIGHT` for the text size in use: what to keep clear of. */
export function useTabBarHeight(): number {
  const { width, fontScale } = useWindowDimensions();
  return TAB_BAR_HEIGHT + taller(tabPlaces(inBar(width), fontScale).size);
}

/**
 * The phone's tab bar: a flat strip of paper with a line along the top. A short
 * dark mark hangs from the line over the tab you are in, and its drawing is
 * highlighted.
 */
export function TabBar({ badges, width, bottom, front, onGo }: {
  badges: TabBadges;
  width: number;
  bottom: number;
  front: TabName;
  onGo: (tab: TabInfo) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const inner = inBar(width);
  const { size, widths } = tabPlaces(inner, fontScale);
  return (
    <View style={[styles.bar, { height: TAB_BAR_HEIGHT + taller(size) + bottom }]}>
      <Grain opacity={0.14} frequency={0.85} blendMode="srcOver" style={styles.grain} />
      <View pointerEvents="none" style={styles.line} />
      <View style={[styles.row, { width: inner }]} accessibilityRole="tablist">
        {TABS.map((tab, index) => (
          <Place
            key={tab.name}
            tab={tab}
            width={widths[index]}
            size={size}
            badge={badges[tab.name]}
            isFocused={tab.name === front}
            onPress={() => onGo(tab)}
          />
        ))}
      </View>
    </View>
  );
}

function Place({
  tab,
  width,
  size,
  badge,
  isFocused,
  onPress,
}: { tab: TabInfo; width: number; size: number; badge?: number; isFocused: boolean; onPress: () => void }) {
  const reduced = useReducedMotion();
  const on = useSharedValue(isFocused ? 1 : 0);
  useEffect(() => {
    const to = isFocused ? 1 : 0;
    on.set(reduced ? to : withSpring(to, { damping: 17, stiffness: 260 }));
  }, [isFocused, reduced, on]);
  const mark = useAnimatedStyle(() => ({ opacity: on.get() > 0.02 ? 1 : 0, transform: [{ scaleX: Math.max(0, on.get()) }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tabLabel(tab, badge)}
      aria-selected={isFocused}
      // Pressed and held on an iPhone set to large text, the system shows it larger still.
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={tab.label}
      onPress={() => {
        if (!isFocused) haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.place, { width, height: PLACE + taller(size), opacity: pressed && !isFocused ? 0.6 : 1 }]}>
      <Animated.View pointerEvents="none" style={[styles.mark, mark]} />
      <TabIcon tab={tab} size={26} on={isFocused} />
      <Text
        style={[styles.label, { fontSize: size, lineHeight: (size / LABEL.size) * LABEL.leading }, isFocused && styles.labelOn]}
        numberOfLines={1}
        allowFontScaling={false}>
        {tab.label}
      </Text>
      {badge ? <BadgeDot count={badge} style={{ left: width / 2 + 8, top: 6 }} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', backgroundColor: colors.card },
  grain: { opacity: 0.5 },
  line: { position: 'absolute', left: 0, right: 0, top: 0, height: 1.5, backgroundColor: '#2B2A27' },
  row: { flexDirection: 'row' },
  place: { alignItems: 'center', justifyContent: 'flex-end' },
  mark: { position: 'absolute', top: 0, width: 46, height: 5, borderBottomLeftRadius: 3, borderBottomRightRadius: 4, backgroundColor: colors.ink },
  label: { fontFamily: font.inter.medium, color: '#4A463E', marginTop: 2 },
  labelOn: { fontFamily: font.inter.bold, color: colors.ink },
});
