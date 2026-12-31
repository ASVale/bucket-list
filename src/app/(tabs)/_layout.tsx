import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BREAKPOINTS, useLayout } from '@/ui/layout';
import { useTabBadges } from '@/ui/shell/badges';
import { RailWidth } from '@/ui/shell/room';
import { RAIL, SideRail } from '@/ui/shell/SideRail';
import { TAB_BAR_OVERLAP, TabBar, useTabBarHeight } from '@/ui/shell/TabBar';
import { TABS } from '@/ui/shell/tabs';
import { colors } from '@/ui/tokens';

/**
 * The four tabs. On a phone the bar runs along the foot; on an iPad or a wide
 * window it becomes the binder's side rail. `useSafeAreaInsets()` inside a tab
 * already allows for whichever is showing.
 */
export default function TabsLayout() {
  const { size, width } = useLayout();
  const insets = useSafeAreaInsets();
  const badges = useTabBadges();
  const barHeight = useTabBarHeight();
  const regular = size === 'regular';
  const wide = width >= BREAKPOINTS.wide;
  const rail = regular ? (wide ? RAIL.wide : RAIL.narrow) + insets.left : 0;

  const inside = useMemo(
    () =>
      regular
        ? { ...insets, left: 0 }
        : // The slot stops at the bar; only the front tab reaches up over it.
          { ...insets, bottom: TAB_BAR_OVERLAP },
    [insets, regular],
  );

  return (
    <Tabs style={styles.all}>
      {regular ? <SideRail badges={badges} wide={wide} insets={insets} /> : null}
      <View
        key="slot"
        style={[styles.slot, !regular && { marginBottom: barHeight - TAB_BAR_OVERLAP + insets.bottom }]}>
        <RailWidth.Provider value={rail}>
          <SafeAreaInsetsContext.Provider value={inside}>
            <TabSlot style={styles.slot} />
          </SafeAreaInsetsContext.Provider>
        </RailWidth.Provider>
      </View>
      {regular ? null : <TabBar badges={badges} width={width} bottom={insets.bottom} />}
      {/* Says which routes are tabs. What is seen is the bar or the rail above. */}
      <TabList style={styles.hidden}>
        {TABS.map(({ name, href }) => (
          <TabTrigger key={name} name={name} href={href} />
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, flexDirection: 'row', backgroundColor: colors.paper },
  slot: { flex: 1 },
  hidden: { display: 'none' },
});
