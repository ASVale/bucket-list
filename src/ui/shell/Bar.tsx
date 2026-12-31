import { useRouter, useSegments } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/state/session';

import { Aside, BREAKPOINTS, layoutFor } from '../layout';
import { useTabBadges, type TabName } from './badges';
import { useFrontTab } from './front';
import { useKeyboardUp } from './keyboard';
import { BySystem, closeOver, OverLayer, useAnythingOver } from './Over';
import { BAR_GAP, BarHeight, RailWidth } from './room';
import { hasBar, presentationOf } from './screens';
import { RAIL, SideRail } from './SideRail';
import { TabBar, useTabBarHeight } from './TabBar';
import { TABS, type TabInfo } from './tabs';

/** What the bar takes of the foot of a screen that has one, or the rail of its left side. */
const Taken = createContext({ foot: 0, rail: 0, typing: false });

/** A device draws its own sheets, over everything the app has on the screen. */
const NATIVE_SHEETS = Platform.OS !== 'web';

/**
 * The tabs, once for the whole app and over all of its screens, so that they are
 * always there: on a phone the bar along the foot, on an iPad or a wide window
 * the side rail. Which screens have none is for `hasBar` to say.
 * The room it takes is given to each screen by `ScreenRoom`.
 */
export function BarHost({ children }: { children: ReactNode }) {
  const status = useSession((state) => state.status);
  // Someone reading the terms before they have joined has no lists to go to.
  const someone = status === 'guest' || status === 'signed-in';
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const barHeight = useTabBarHeight();
  const typing = useKeyboardUp();
  const regular = layoutFor(width, height).size === 'regular';
  const wide = width >= BREAKPOINTS.wide;
  const foot = someone && !regular ? barHeight : 0;
  const rail = someone && regular ? (wide ? RAIL.wide : RAIL.narrow) + insets.left : 0;
  const taken = useMemo(() => ({ foot, rail, typing }), [foot, rail, typing]);

  const here = (useSegments() as string[]).join('/');
  // On an iPhone the keyboard and a sheet are laid over the bar. Elsewhere it would stand on them.
  const covered = (typing && Platform.OS !== 'ios' && !regular) || (Platform.OS === 'android' && presentationOf(here) === 'sheet');
  const shows = someone && hasBar(here) && !covered;
  return (
    <Taken.Provider value={taken}>
      <View style={styles.fill}>
        {shows && regular ? <Rail wide={wide} insets={insets} /> : null}
        <Under key="screens">{children}</Under>
        <OverLayer foot={shows ? foot : 0} rail={shows ? rail : 0} />
        {shows && !regular ? <Foot width={width} bottom={insets.bottom} /> : null}
      </View>
    </Taken.Provider>
  );
}

/** The screens. Out of reach of the keyboard and of a screen reader while something is laid over them. */
function Under({ children }: { children: ReactNode }) {
  const over = useAnythingOver();
  const box = useRef<ViewInstance>(null);
  // What is laid over notes where the focus was before it is taken away here, and
  // gives it back once it can be had again: so the one is late, and the other early.
  const inert = (on: boolean) => {
    if (Platform.OS === 'web' && box.current) (box.current as unknown as HTMLElement).inert = on;
  };
  useEffect(() => {
    if (over) inert(true);
  }, [over]);
  useLayoutEffect(() => {
    if (!over) inert(false);
  }, [over]);
  const hidden = Platform.OS === 'web' ? null : ({ accessibilityElementsHidden: over, importantForAccessibility: over ? 'no-hide-descendants' : 'auto' } as const);
  return <View ref={box} {...hidden} style={styles.fill}>{children}</View>;
}

/**
 * Goes to a tab as it is with nothing opened from it, whatever is on top. To
 * another tab it is two steps, first back to the one in front: a browser then has
 * that one behind it, for its own Back.
 */
function useTabs(): { front: TabName; onGo: (tab: TabInfo) => void } {
  const router = useRouter();
  const front = useFrontTab();
  const opened = (useSegments() as string[])[0] !== '(tabs)';
  const onGo = useCallback((tab: TabInfo) => {
    closeOver();
    if (tab.name === front) return router.dismissTo(tab.href);
    if (opened) router.dismissTo(TABS.find(({ name }) => name === front)!.href);
    router.navigate(tab.href);
  }, [router, front, opened]);
  return { front, onGo };
}

function Foot(props: { width: number; bottom: number }) {
  return <TabBar {...props} {...useTabs()} badges={useTabBadges()} />;
}

function Rail(props: { wide: boolean; insets: { top: number; bottom: number; left: number } }) {
  return <SideRail {...props} {...useTabs()} badges={useTabBadges()} />;
}

/**
 * Round every screen of a navigator: leaves it the room the bar does not take.
 * It goes by the screen's own name and not by what is in front, so that a page
 * does not move when something without a bar opens over it.
 *
 * On a phone a page goes on behind the bar, and `useSafeAreaInsets().bottom` is
 * what to keep clear of. A tab stops at the bar instead. Beside the rail,
 * `useLayout().width` is what is left.
 */
export function ScreenRoom({ name, children }: { name: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const taken = useContext(Taken);
  const isTab = name === '(tabs)';
  const has = hasBar(name);
  const rail = has ? taken.rail : 0;
  // With the keyboard up there is no bar to keep clear of. An open list is left
  // as it is on a phone: it would be laid out, and painted, all over again.
  const still = name === 'list/[id]/index' && Platform.OS !== 'web';
  const foot = has && (still || !taken.typing) ? taken.foot : 0;
  const inside = useMemo(
    () => ({
      ...insets,
      ...(rail ? { left: 0 } : null),
      ...(foot ? { bottom: isTab ? 0 : insets.bottom + foot + BAR_GAP } : null),
    }),
    [insets, foot, rail, isTab],
  );
  const presented = presentationOf(name);
  const bySystem = NATIVE_SHEETS && (presented === 'sheet' || presented === 'full');
  if (bySystem && presented === 'sheet') return <BySystem.Provider value>{children}</BySystem.Provider>;
  return (
    <View style={[styles.fill, { paddingLeft: rail, paddingBottom: isTab && foot ? foot + insets.bottom : 0 }]}>
      <RailWidth.Provider value={isTab ? rail : 0}>
        <Aside.Provider value={isTab ? 0 : rail}>
          <BarHeight.Provider value={foot}>
            <SafeAreaInsetsContext.Provider value={inside}>
              <BySystem.Provider value={bySystem}>{children}</BySystem.Provider>
            </SafeAreaInsetsContext.Provider>
          </BarHeight.Provider>
        </Aside.Provider>
      </RailWidth.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
