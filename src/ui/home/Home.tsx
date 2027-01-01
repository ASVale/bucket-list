import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { groupActions } from '@/state/social';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { BucketLoad } from '../brand/BucketLoad';
import { Paper } from '../launcher/Paper';
import { useLayout } from '../layout';
import { SHARING, sharingName, type OwnVisibility } from '../listsettings/words';
import { LIST_SORTS } from '../listSorts';
import { useLarger } from '../shell/larger';
import { listPath } from '../shell/openOnList';
import { useContentWidth } from '../shell/room';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { useAside } from './aside';
import { BucketPane } from './BucketPane';
import { ErrandsPane } from './ErrandsPane';
import { Found } from './Found';
import { showTab, togglePinned, useHome, type HomeTab } from './homeStore';
import { HomeTabs, tabScale, TABS } from './HomeTabs';
import { ListMenu, type MenuChoice } from './ListMenu';
import type { OpenMenu, Spot } from './menu';
import { NewButton } from './NewButton';
import { SearchLine } from './SearchLine';
import { searchLists } from './search';
import { placeAlong } from './sections';
import { Slip, slipKey, type SlipWords } from './Slip';
import { tabOf, useSorts } from './sorts';
import { forgetSort } from './startList';
import { tilesFor } from './tiles';

const Arranging = lazy(() => import('./Arranging'));

/** From this much room both sorts are on the page at once, side by side. */
const BOTH_FROM = 880;
const WIDEST = 1240;
/** How soon after the first tab is drawn the other is drawn beside it. */
const OTHER_MS = 160;

/** The Lists tab: your bucket lists and your errands, a tab each. */
export function Home() {
  const listsIn = useStore((state) => state.hydrated);
  const homeIn = useHome((state) => state.hydrated);
  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <Paper />
      {/* Which tab, what is pinned and every list are known before any of it is drawn. */}
      {listsIn && homeIn ? <Lists /> : <BucketLoad label="Fetching your lists" quiet size={112} style={{ flex: 1 }} />}
    </View>
  );
}

function Lists() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, gutter } = useLayout();
  const room = useContentWidth();
  const { k, big } = useLarger();
  const sorts = useSorts();
  const { all, said } = sorts;
  const both = room >= BOTH_FROM;
  const width = Math.min(room - gutter * 2, WIDEST);
  const margin = (room - width) / 2;
  const foot = insets.bottom + space.xxl;

  const [text, setText] = useState('');
  const wanted = text.trim();
  // Heard of only while searching, so that what is found keeps up with a note or a tick.
  const trackers = useStore((state) => (wanted ? state.trackers : null));
  const found = useMemo(() => (trackers ? searchLists(wanted, all, trackers) : null), [wanted, all, trackers]);
  const sortOf = useCallback(
    (id: string) => {
      const list = useStore.getState().lists[id];
      return list ? tabOf(list, said) : 'lookBack';
    },
    [said],
  );

  // ---- the two tabs, side by side on one strip ----

  const pager = useAnimatedRef<Animated.ScrollView>();
  const reduced = useReducedMotion();
  const [start] = useState(() => TABS.indexOf(useHome.getState().tab));
  const progress = useSharedValue(start);
  /** While the strip runs to a tab that was pressed, where it is on the way says nothing. */
  const going = useSharedValue(-1);
  const [lifted, setLifted] = useState<Record<HomeTab, boolean>>({ lookBack: false, errands: false });
  const lift = useMemo(() => {
    const of = (tab: HomeTab) => (up: boolean) => setLifted((was) => (was[tab] === up ? was : { ...was, [tab]: up }));
    return { lookBack: of('lookBack'), errands: of('errands') };
  }, []);

  const go = useCallback(
    (tab: HomeTab, animated = true) => {
      showTab(tab);
      setText('');
      const to = TABS.indexOf(tab);
      if (Math.abs(progress.get() - to) < 0.01) return;
      going.set(to);
      pager.current?.scrollTo({ x: to * room, animated: animated && !reduced });
    },
    [pager, progress, going, room, reduced],
  );
  const landed = useCallback((at: number) => showTab(TABS[at]), []);
  const onScroll = useAnimatedScrollHandler(
    {
      onScroll: ({ contentOffset: { x } }) => {
        const at = room > 0 ? x / room : 0;
        progress.set(at);
        if (going.get() >= 0 && Math.abs(at - going.get()) < 0.01) going.set(-1);
      },
      onBeginDrag: () => {
        going.set(-1);
      },
    },
    [room],
  );
  useAnimatedReaction(
    () => (going.get() >= 0 ? -1 : progress.get() < 0.5 ? 0 : 1),
    (at, was) => {
      if (at >= 0 && was !== null && was !== at) scheduleOnRN(landed, at);
    },
    [landed],
  );
  // On the open tab before it is painted, and again when the window changes shape.
  useLayoutEffect(() => {
    if (!both) pager.current?.scrollTo({ x: TABS.indexOf(useHome.getState().tab) * room, animated: false });
  }, [pager, room, both]);

  // ---- lists that have come since the page was last looked at ----

  const known = useRef<Set<string> | null>(null);
  const [arrived, setArrived] = useState<readonly string[]>(NONE);
  useFocusEffect(
    useCallback(() => {
      forgetSort();
      const { order, lists } = useStore.getState();
      const before = known.current;
      const fresh = before ? order.filter((id) => !before.has(id)) : [];
      setArrived((was) => (fresh.length || was.length ? fresh : was));
      if (fresh.length) {
        const { trackers } = useStore.getState();
        const tab = tabOf(lists[fresh[0]], { [fresh[0]]: trackers[fresh[0]]?.lookBack });
        if (tab !== useHome.getState().tab) go(tab, false);
      }
      return () => {
        known.current = new Set(useStore.getState().order);
      };
    }, [go]),
  );

  // ---- what can be done with a list ----

  const [arranging, setArranging] = useState<{ chosen: string | null } | null>(null);
  const [menu, setMenu] = useState<{ collection: Collection; at?: Spot; seeing?: boolean } | null>(null);
  const [slip, setSlip] = useState<SlipWords | null>(null);
  const openMenu = useCallback<OpenMenu>((collection, at) => {
    haptic.thud();
    setMenu({ collection, at });
  }, []);
  const closeMenu = useCallback(() => setMenu(null), []);
  const slipGone = useCallback((key: number) => setSlip((was) => (was?.key === key ? null : was)), []);
  const arrange = useCallback(() => setArranging({ chosen: null }), []);
  const isArranging = arranging !== null && all.length > 0;

  useEffect(() => {
    if (!isArranging && !wanted) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setArranging(null);
      setText('');
      return true;
    });
    return () => back.remove();
  }, [isArranging, wanted]);

  const choices: MenuChoice[] = [];
  const see = async (id: string, title: string, to: OwnVisibility, was: OwnVisibility) => {
    if (to === was) return;
    const result = await groupActions.setVisibility(id, to);
    // Said there, with what can be done about it.
    if (!result.ok) return router.push(`${listPath(id)}/settings?tried=${to}` as Href);
    setSlip({ key: slipKey(), title, line: `Who can see it: ${sharingName(to)}`, undo: () => void groupActions.setVisibility(id, was) });
  };
  if (menu?.seeing) {
    const { id, title } = menu.collection;
    const was = useStore.getState().meta[id]?.visibility ?? 'groups';
    if (was !== 'group') {
      for (const { visibility, title: label, short } of SHARING) {
        choices.push({ icon: visibility === was ? 'tick' : undefined, label, now: short, chosen: visibility === was, onPress: () => void see(id, title, visibility, was) });
      }
    }
  } else if (menu) {
    const { id, title } = menu.collection;
    const tab = sortOf(id);
    const isPinned = useHome.getState().pinned.includes(id);
    if (isArranging) {
      for (const [by, icon, label] of [[-1, 'up', 'Move up'], [1, 'down', 'Move down']] as const) {
        const ids = placeAlong(tab, sorts[tab], useHome.getState().pinned, id, by);
        if (ids) choices.push({ icon, label, onPress: () => useStore.getState().reorderLists(ids) });
      }
    } else {
      choices.push({ icon: 'move', label: 'Move', onPress: () => {
        setText('');
        setArranging({ chosen: id });
      } });
    }
    choices.push(
      { icon: 'pin', label: isPinned ? 'Unpin' : 'Pin to the top', onPress: () => togglePinned(id) },
      { icon: 'archive', label: 'Archive', onPress: () => {
        useStore.getState().archiveList(id);
        setSlip({ key: slipKey(), title, line: 'Archived, with nothing lost', undo: () => useStore.getState().unarchiveList(id) });
      } },
    );
    const sees = useStore.getState().meta[id]?.visibility ?? 'groups';
    if (sees !== 'group' && !isArranging) {
      choices.push({ icon: 'eye', label: 'Who can see it', now: sharingName(sees), stays: true, onPress: () => setMenu({ ...menu, seeing: true }) });
    }
    choices.push({ icon: 'settings', label: 'Settings', onPress: () => router.push(`${listPath(id)}/settings`) });
  }

  // ---- how much room each part has ----

  const tab = useHome((state) => state.tab);
  const [other, setOther] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => startTransition(() => setOther(true)), OTHER_MS);
    return () => clearTimeout(timer);
  }, []);
  const errandsWidth = Math.min(400, Math.max(320, width * 0.36));
  const bucketWidth = both ? width - errandsWidth - PANE_EDGE * 2 : width;
  const { across, tile, beside } = useMemo(() => tilesFor(bucketWidth, k), [bucketWidth, k]);
  const small = width < 340;
  // In very large text the button goes down beside the search, and the names of the tabs have the line to themselves.
  const newWidth = big ? 0 : (small ? 44 : 84) + 10;
  const scale = Math.min(k, tabScale(width - newWidth));
  const covered = found !== null || isArranging;
  const shut = useAside(covered);
  const edge = both ? PANE_EDGE : margin;

  const panes: Record<HomeTab, ReactNode> = {
    lookBack: (
      <BucketPane
        lists={sorts.lookBack} archived={sorts.archived.lookBack} width={bucketWidth} margin={edge} foot={foot} arrived={arrived}
        across={across} tile={tile} beside={beside} onMenu={openMenu} onArrange={arrange} onLifted={lift.lookBack}
      />
    ),
    errands: (
      <ErrandsPane
        lists={sorts.errands} archived={sorts.archived.errands} width={both ? errandsWidth : width} margin={edge} foot={foot} arrived={arrived}
        onMenu={openMenu} onArrange={arrange} onLifted={lift.errands} onSlip={setSlip}
      />
    ),
  };
  const up = !covered && (both ? lifted.lookBack || lifted.errands : lifted[tab]);
  const search = <SearchLine text={text} onText={setText} />;

  return (
    <>
      <View style={[styles.top, { paddingTop: insets.top + (size === 'regular' ? space.xl : space.sm), paddingHorizontal: margin }, up && styles.lifted]}>
        {isArranging ? (
          <View style={styles.line}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>Arrange lists</Text>
            <TextButton label="Done" accessibilityLabel="Done arranging" onPress={() => setArranging(null)} style={styles.done} />
          </View>
        ) : both ? (
          <View style={styles.sides}>
            <View style={[styles.line, styles.side, { width: bucketWidth }]}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>{LIST_SORTS.lookBack.many}</Text>
              <View style={styles.search}>{search}</View>
              <NewButton tab="lookBack" scale={Math.min(k, 1.35)} />
            </View>
            <View style={[styles.line, styles.side, { width: errandsWidth }]}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>{LIST_SORTS.errands.many}</Text>
              <NewButton tab="errands" scale={Math.min(k, 1.35)} />
            </View>
          </View>
        ) : (
          <>
            <View style={styles.line}>
              <HomeTabs progress={progress} scale={scale} onGo={go} />
              {big ? null : <NewButton tab={tab} small={small} scale={k} />}
            </View>
            {big ? (
              <View style={styles.line}>
                <View style={styles.search}>{search}</View>
                <NewButton tab={tab} small={small} scale={Math.min(k, 1.5)} />
              </View>
            ) : search}
          </>
        )}
      </View>

      <View style={styles.body}>
        <View {...shut} pointerEvents={covered ? 'none' : 'auto'} style={styles.body}>
          {both ? (
            <View style={[styles.panes, styles.body, { marginLeft: margin - PANE_EDGE }]}>
              <View style={{ width: bucketWidth + PANE_EDGE * 2 }}>{panes.lookBack}</View>
              <View style={{ width: errandsWidth + PANE_EDGE * 2 }}>{panes.errands}</View>
            </View>
          ) : (
            <Animated.ScrollView
              ref={pager}
              horizontal
              pagingEnabled
              directionalLockEnabled
              bounces={false}
              overScrollMode="never"
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16}
              contentOffset={{ x: start * room, y: 0 }}
              onScroll={onScroll}
              style={styles.body}>
              {TABS.map((one) => (
                <Page key={one} on={one === tab} width={room}>
                  {other || one === tab ? panes[one] : null}
                </Page>
              ))}
            </Animated.ScrollView>
          )}
        </View>
        {found ? (
          <View style={styles.over}>
            <Paper />
            <Found
              text={wanted} found={found} tabOf={sortOf} {...tilesFor(width, k)} room={{ width, margin }} foot={foot}
              onMenu={openMenu} onClear={() => setText('')}
            />
          </View>
        ) : null}
        {isArranging ? (
          <View style={styles.over}>
            <Paper />
            <Suspense fallback={null}>
              <Arranging
                tabs={(both ? TABS : [tab]).map((one) => ({ tab: one, title: both ? LIST_SORTS[one].many : null, lists: sorts[one] })).filter(({ lists }) => lists.length > 0)}
                width={width} margin={margin} foot={foot} chosen={arranging.chosen} onMenu={openMenu}
              />
            </Suspense>
          </View>
        ) : null}
      </View>

      {slip ? <Slip key={slip.key} words={slip} bottom={insets.bottom + 14} onGone={slipGone} /> : null}
      {menu ? <ListMenu collection={menu.collection} title={menu.seeing ? `Who can see ${menu.collection.title}` : undefined} at={menu.at} choices={choices} onClose={closeMenu} /> : null}
    </>
  );
}

/** One tab's page of the strip. The one out of sight is not there for a screen reader or the keyboard. */
function Page({ on, width, children }: { on: boolean; width: number; children: ReactNode }) {
  const aside = useAside(!on);
  return <View {...aside} role="tabpanel" style={[styles.pane, { width }]}>{children}</View>;
}

const NONE: readonly string[] = [];
/** Kept free round each side of a wide page, for shadows to fall in. */
const PANE_EDGE = 20;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  top: { zIndex: 5, paddingBottom: 5 },
  lifted: { boxShadow: '0px 1px 0px #CFCABD, 0px 6px 12px -6px rgba(50,40,20,0.22)' },
  line: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  sides: { flexDirection: 'row', columnGap: PANE_EDGE * 2 },
  // Each pane has the room between them inside it, for what leans out.
  panes: { flexDirection: 'row' },
  side: { columnGap: space.lg },
  search: { flex: 1, minWidth: 0, maxWidth: 360 },
  title: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 25, lineHeight: 32, letterSpacing: -1, color: colors.ink },
  done: { alignSelf: 'center', paddingHorizontal: space.sm },
  body: { flex: 1, minHeight: 0 },
  pane: { height: '100%' },
  over: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
});
