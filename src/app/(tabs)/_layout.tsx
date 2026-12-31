import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

import { TABS } from '@/ui/shell/tabs';

/** Back goes to the tab they were on before, and not always to the first: also a browser's Back. */
const OPTIONS = { backBehavior: 'history' } as const;

/**
 * The four tabs. The bar or the side rail is drawn by the root layout, over
 * every screen of the app (see `BarHost`); `useSafeAreaInsets()` inside a tab
 * already allows for whichever is showing.
 */
export default function TabsLayout() {
  return (
    <Tabs style={styles.fill} options={OPTIONS}>
      <TabSlot style={styles.fill} />
      {/* Says which routes are tabs. */}
      <TabList style={styles.hidden}>
        {TABS.map(({ name, href }) => (
          <TabTrigger key={name} name={name} href={href} />
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
});
