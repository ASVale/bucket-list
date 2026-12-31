import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useAnimatedRef, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { useArchivedCollections, useCollections } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { DISMISS_ON_DRAG } from '../keyboard';
import { DeskPaper } from '../launcher/DeskPaper';
import { useLayout } from '../layout';
import { OnThisDay, useMemoryToday } from '../memories/OnThisDay';
import { useLarger } from '../shell/larger';
import { NewListPencil } from '../shell/NewListPencil';
import { useContentWidth } from '../shell/room';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { DeskCard } from '../wrapped/entry/DeskCard';
import { ArchiveDrawer } from './ArchiveDrawer';
import { DeskObjects } from './DeskObjects';
import { useDesk } from './deskStore';
import { DueStrip } from './DueStrip';
import { EmptyDesk } from './EmptyDesk';
import { RewardsSlot } from './RewardsSlot';
import { passes, searchLists, type DeskFilter } from './search';
import { SearchHits } from './SearchHits';
import { SearchLine } from './SearchLine';
import { bigOnes, lastTicked } from './sizes';
import { Spine } from './Spine';

const ArrangeBoard = lazy(() => import('./ArrangeBoard'));

/** Past this many lists, looking for one by eye takes too long. */
const SEARCH_FROM = 11;
const UNDO_MS = 6000;
/** A list added this recently is seen being put down on the desk. */
const JUST_MS = 10_000;

/** The Lists tab: everything you are keeping, as objects on a desk. */
export function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { size, gutter } = useLayout();
  const regular = size === 'regular';
  const room = useContentWidth();
  const { k, lines } = useLarger();
  // 600 to 767 points is the phone's arrangement with wider margins.
  const width = Math.min(room - gutter * 2, regular ? 1120 : 520);
  const margin = (room - width) / 2;

  const listsIn = useStore((state) => state.hydrated);
  const deskIn = useDesk((state) => state.hydrated);
  const today = useMemoryToday();
  // Everything that takes up room is known before any of it is drawn.
  const ready = listsIn && deskIn && today.settled;
  const collections = useCollections();
  const anyPutAway = useArchivedCollections().length > 0;
  const pinned = useDesk((state) => state.pinned);
  const scroller = useAnimatedRef<Animated.ScrollView>();

  const [arranging, setArranging] = useState(false);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<DeskFilter>('all');
  const searchable = collections.length >= SEARCH_FROM;
  const searching = searchable && (text.trim() !== '' || filter !== 'all');

  const { usedAt, arrived } = useLatest(ready);
  const big = useMemo(
    () => bigOnes(collections.map(({ id }) => id), usedAt, pinned, width > 860 ? 7 : regular ? 6 : 4),
    [collections, usedAt, pinned, width, regular],
  );

  const found = useMemo(() => {
    if (!searching) return { lists: collections, hits: [], more: 0 };
    const { trackers, meta } = useStore.getState();
    const within = collections.filter((list) =>
      passes(filter, list, trackers[list.id], meta[list.id]?.visibility),
    );
    return searchLists(text, within, trackers);
  }, [searching, collections, filter, text]);

  const startArranging = useCallback(() => {
    haptic.thud();
    setArranging(true);
  }, []);

  const [justPutAway, setJustPutAway] = useState<Collection | null>(null);
  const putAway = useCallback((collection: Collection) => {
    haptic.thud();
    useStore.getState().archiveList(collection.id);
    setJustPutAway(collection);
  }, []);
  useEffect(() => {
    if (!justPutAway) return;
    const timer = setTimeout(() => setJustPutAway(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [justPutAway]);

  const empty = collections.length === 0;
  const isArranging = arranging && !empty;
  const undo = useLive(justPutAway && `${justPutAway.title} is in the drawer`);

  return (
    <View style={styles.desk}>
      <StatusBar style="dark" />
      <DeskPaper />
      <Animated.ScrollView
        ref={scroller}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={DISMISS_ON_DRAG}
        contentContainerStyle={{
          paddingTop: insets.top + (regular ? space.xl : space.sm),
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: margin,
        }}>
        <View style={[styles.head, regular && styles.headRegular, k > 1 && styles.wraps]}>
          <Text
            style={[styles.title, regular && styles.titleRegular]}
            accessibilityRole="header"
            maxFontSizeMultiplier={PLAIN}>
            {isArranging ? 'Tidying up' : 'Bucket List'}
          </Text>
          {isArranging ? (
            <TextButton
              label="Done"
              accessibilityLabel="Done arranging"
              onPress={() => setArranging(false)}
              style={styles.done}
            />
          ) : regular || empty ? null : (
            <NewListPencil wide={room >= 350} onPress={() => router.push('/new')} />
          )}
        </View>

        {ready ? (
          <Animated.View entering={reduced ? undefined : FadeIn.duration(180)}>
            {empty ? (
              <EmptyDesk width={width} allPutAway={anyPutAway} />
            ) : isArranging ? (
              <Suspense fallback={<OnEdge collections={collections} width={width} />}>
                <ArrangeBoard collections={collections} width={width} scrollRef={scroller} onPutAway={putAway} />
              </Suspense>
            ) : (
              <>
                {searching ? null : (
                  <>
                    <DeskCard width={width} />
                    <RewardsSlot width={width} />
                    <DueStrip width={width} bleed={margin} />
                    <OnThisDay today={today} width={width} />
                  </>
                )}
                <View style={[styles.section, k > 1 && styles.wraps]}>
                  <Text style={styles.sectionTitle} accessibilityRole="header">
                    {searching ? foundWords(found.lists.length, found.hits.length) : 'Your lists'}
                  </Text>
                  <TextButton label="Arrange" accessibilityLabel="Arrange your lists" onPress={startArranging} />
                </View>
                {searchable ? (
                  <SearchLine
                    text={text}
                    filter={filter}
                    onText={setText}
                    onFilter={setFilter}
                    wide={width >= 640}
                  />
                ) : null}
                {found.lists.length > 0 ? (
                  <DeskObjects
                    collections={found.lists}
                    big={big}
                    pinned={pinned}
                    arrived={arrived}
                    width={width}
                    blank={!searching}
                    onHold={startArranging}
                  />
                ) : found.hits.length === 0 ? (
                  <Nothing
                    text={text.trim()}
                    filter={filter}
                    onClear={() => {
                      setText('');
                      setFilter('all');
                    }}
                  />
                ) : null}
                <SearchHits hits={found.hits} more={found.more} />
              </>
            )}
            {searching && !isArranging ? null : (
              <ArchiveDrawer
                width={width}
                onOpened={() => scroller.current?.scrollToEnd({ animated: !reduced })}
              />
            )}
          </Animated.View>
        ) : null}
      </Animated.ScrollView>

      {justPutAway ? (
        <Animated.View
          key={justPutAway.id}
          entering={reduced ? undefined : FadeInDown.duration(200)}
          exiting={reduced ? undefined : FadeOut.duration(150)}
          {...undo}
          style={[styles.undo, { bottom: insets.bottom + space.md }]}>
          <Text style={styles.undoText} numberOfLines={lines(2)}>
            {justPutAway.title} is in the drawer
          </Text>
          <TextButton
            label="Undo"
            accessibilityLabel={`Take ${justPutAway.title} back out`}
            onPress={() => {
              useStore.getState().unarchiveList(justPutAway.id);
              setJustPutAway(null);
            }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** The pile, before the code that lets it be dragged has arrived. */
function OnEdge({ collections, width }: { collections: Collection[]; width: number }) {
  return (
    <View style={styles.onEdge}>
      {collections.slice(0, 10).map((collection) => (
        <Spine key={collection.id} collection={collection} width={Math.min(width, 520) - 132} />
      ))}
    </View>
  );
}

function foundWords(lists: number, hits: number): string {
  if (lists === 0) return hits === 0 ? 'Nothing found' : 'Found';
  return lists === 1 ? 'One list' : `${lists} lists`;
}

const NOTHING: Record<Exclude<DeskFilter, 'all'>, string> = {
  going: 'Nothing is on the go just now.',
  fresh: 'Every list has been started. Well done.',
  finished: 'No list is finished yet. They get there.',
  shared: 'None of your lists is shared. You can change that in a list’s settings.',
};

function Nothing({ text, filter, onClear }: { text: string; filter: DeskFilter; onClear: () => void }) {
  return (
    <View style={styles.nothing}>
      <Text style={styles.nothingText}>
        {text || filter === 'all'
          ? `“${text}” is not on any of ${filter === 'all' ? 'your' : 'these'} lists.`
          : NOTHING[filter]}
      </Text>
      <TextButton label="Show every list" onPress={onClear} />
    </View>
  );
}

/**
 * When each list was last used (opened, or something on it ticked), and which
 * have only just been added. Looked at when the desk comes into view and not in
 * between, so nothing changes size under your finger.
 */
function useLatest(ready: boolean) {
  const [latest, setLatest] = useState<{ usedAt: Record<string, number>; arrived: string[] }>(NEVER);
  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      const { opened } = useDesk.getState();
      const { trackers, meta, order } = useStore.getState();
      const usedAt: Record<string, number> = {};
      const arrived: string[] = [];
      for (const id of order) {
        const added = Date.parse(meta[id]?.addedAt ?? '') || 0;
        usedAt[id] = Math.max(opened[id] ?? 0, added, lastTicked(trackers[id]));
        if (Date.now() - added < JUST_MS) arrived.push(id);
      }
      setLatest({ usedAt, arrived });
    }, [ready]),
  );
  return latest;
}
const NEVER = { usedAt: {}, arrived: [] };

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.paper },
  head: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.md,
  },
  // For larger text: what stands at the end of the line goes under it.
  wraps: { flexWrap: 'wrap', columnGap: space.md },
  headRegular: { minHeight: 52, marginBottom: space.lg },
  title: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 32, lineHeight: 40, letterSpacing: -1.2, color: colors.ink },
  titleRegular: { fontSize: 38, lineHeight: 46, letterSpacing: -1.6 },
  done: { alignSelf: 'center', paddingHorizontal: space.sm },
  onEdge: { gap: 10, paddingTop: 60 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: colors.ink },
  nothing: { paddingVertical: space.xl, gap: space.xs },
  nothingText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: colors.ink },
  undo: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 420,
    marginHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: 4,
    backgroundColor: colors.card,
    borderRadius: 3,
    borderLeftWidth: 5,
    borderLeftColor: colors.highlighter,
    boxShadow: '2px 8px 20px rgba(40,30,10,0.32)',
  },
  undoText: { flexShrink: 1, fontFamily: font.inter.medium, fontSize: 15, lineHeight: 20, color: colors.ink },
});
