import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View, type ViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { AdSlot } from '@/services/ads';
import type { Activity, PersonCard } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useFeed, useFriends, useMyActivity } from '@/state/social';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { LiveText } from '../a11y/Live';
import { PLAIN } from '../a11y/textScale';
import { useLayout } from '../layout';
import { openOnList } from '../shell/openOnList';
import { Sketch } from '../sketch/Sketch';
import { BucketMark } from '../brand/BucketLoad';
import { colors, space } from '../tokens';
import { Pencilled, ProblemLine, ProblemSlip, Stuck, SugarPaper, useBack } from './bits';
import { FeedEntry } from './FeedEntry';
import { gather } from './gather';
import { MarkButton } from './group/pieces';
import { GuestCard, useCanMeet } from './Guest';
import { page } from './look';
import { comparePath, publishedPath } from './paths';
import { WeekStrip } from './WeekStrip';

/** What friends have been doing, newest first: a page of its own, a press from Friends. */
export function Lately({ onBack, onPerson, small = false }: { onBack?: () => void; onPerson: (person: PersonCard) => void; small?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useLayout();
  const can = useCanMeet();
  const feed = useFeed();
  const noFriends = useFriends().status === 'empty';
  const createdAt = useSession((state) => state.profile?.createdAt);
  const mine = useMyActivity();
  const refreshMine = mine.refresh;
  // Ticks made on a list since this was last looked at belong in the tally.
  useFocusEffect(useCallback(() => {
    void refreshMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));

  const rows = useMemo(() => gather(feed.items, new Date()), [feed.items]);

  const onOpen = useCallback((entry: Activity, whole: boolean) => {
    if (entry.kind === 'badge') return onPerson(entry.person);
    if (entry.kind === 'published') return router.push(publishedPath(entry.list.id));
    const own = useStore.getState().lists[entry.list.id];
    if (whole && own) return openOnList(entry.list.id);
    if (entry.kind === 'ticked' && own?.items.some((item) => item.id === entry.item.id)) {
      return openOnList(entry.list.id, entry.item.id);
    }
    router.push(comparePath(entry.person.id, entry.list.id));
  }, [router, onPerson]);

  return (
    <View style={styles.fill}>
      <SugarPaper />
      <FlatList
        data={can ? rows : []}
        keyExtractor={(row) => row.id}
        style={[styles.list, STAY_PUT]}
        contentContainerStyle={{ paddingTop: insets.top + (onBack ? 8 : space.lg), paddingBottom: insets.bottom + 40, paddingHorizontal: width < 360 ? 16 : 20 }}
        initialNumToRender={7}
        // Pages come by hand and are few; letting rows go makes a browser jump when one is added.
        disableVirtualization={Platform.OS === 'web'}
        maxToRenderPerBatch={60}
        windowSize={21}
        refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={() => void feed.refresh()} tintColor={colors.pencil} />}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              {onBack ? <MarkButton name="back" label="Back" onPress={onBack} style={{ marginLeft: -13 }} /> : null}
              <Text maxFontSizeMultiplier={PLAIN} style={styles.title} accessibilityRole="header">Recent activity</Text>
            </View>
            {feed.items.length > 0 ? <View style={{ marginTop: space.md }}><WeekStrip feed={feed.items} /></View> : null}
            {feed.error && feed.items.length > 0 ? <ProblemLine error={feed.error} /> : null}
          </>
        }
        ListEmptyComponent={
          <View style={{ marginTop: space.lg }}>
            {!can ? <GuestCard />
              : feed.status === 'loading' ? <Pencilled label="Finding out what they’ve been up to" rows={4} height={96} />
              : feed.status === 'error' && feed.error ? <ProblemSlip error={feed.error} onAgain={() => void feed.refresh()} />
              : (
                <Stuck tape={false}>
                  <Text style={styles.emptyTitle}>All quiet</Text>
                  <Text style={styles.emptyText}>{noFriends ? 'Once you’ve added a friend, what they tick off shows here.' : 'None of your friends has ticked anything lately, or they keep it to themselves. You could go first.'}</Text>
                </Stuck>
              )}
          </View>
        }
        renderItem={({ item: row }) => 'heading' in row
          ? <Text style={styles.day} accessibilityRole="header">{row.heading}</Text>
          : <FeedEntry entry={row.entry} more={row.more} small={small} onOpen={onOpen} onPerson={onPerson} />}
        ListFooterComponent={rows.length === 0 ? undefined : (
          <View style={{ paddingTop: space.lg }}>
            {feed.hasMore ? null : (
              <AdSlot placement="friends-feed-end" itemsBefore={feed.items.length} usingSince={createdAt} />
            )}
            <Earlier hasMore={feed.hasMore} loading={feed.loadingMore} oldest={feed.items.at(-1)?.at} onMore={feed.loadMore} />
          </View>
        )}
      />
    </View>
  );
}

/** Its own page, on a phone or by its address. */
export function LatelyPage() {
  const router = useRouter();
  const back = useBack();
  return <Lately onBack={back} onPerson={(person) => router.push(`/user/${encodeURIComponent(person.id)}` as never)} />;
}

/**
 * The foot of the news. Older pages are turned by hand, never by scrolling: the
 * app has no endless feeds. What was being read stays where it was, and at the
 * last page the button's focus passes to the words that take its place.
 */
function Earlier({ hasMore, loading, oldest, onMore }: { hasMore: boolean; loading: boolean; oldest?: string; onMore: () => Promise<boolean> }) {
  const [pressed, setPressed] = useState(false);
  const [failed, setFailed] = useState(false);
  const end = useRef<ViewInstance>(null);
  const over = !hasMore && pressed;
  useEffect(() => {
    // In a browser this must not scroll the page to the words.
    if (over) (end.current as { focus?: (how?: { preventScroll: boolean }) => void } | null)?.focus?.({ preventScroll: true });
  }, [over]);
  return (
    <View style={styles.earlier}>
      {hasMore ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Earlier news"
          aria-busy={loading}
          onPress={() => {
            if (loading) return;
            haptic.tap();
            setPressed(true);
            setFailed(false);
            void onMore().then((ok) => setFailed(!ok));
          }}
          style={({ pressed: down }) => [styles.earlierButton, { opacity: down && !loading ? 0.55 : 1 }]}>
          <Sketch mark="box" color={loading ? colors.faint : colors.ink} seed={7} dashed={loading} />
          {loading ? <BucketMark size={24} /> : null}
          <Text style={styles.earlierText}>{loading ? 'Fetching…' : 'Earlier news'}</Text>
        </Pressable>
      ) : (
        <View ref={end} tabIndex={-1} style={styles.earlierButton}>
          <Text style={styles.end}>That’s everything so far.</Text>
        </View>
      )}
      <LiveText arrives={false} style={styles.earlierNote}>
        {failed ? 'That didn’t load. Try again.' : pressed && !loading ? `Back as far as ${dayMonthYear(oldest)}` : ' '}
      </LiveText>
    </View>
  );
}

/**
 * A browser holds on to whatever has focus when a page grows, which would carry
 * the reader down past everything just added. This leaves the page where it is.
 */
const STAY_PUT = (Platform.OS === 'web' ? { overflowAnchor: 'none' } : null) as ViewStyle | null;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  title: { flex: 1, fontFamily: font.inter.bold, fontSize: 26, lineHeight: 32, letterSpacing: -1, color: colors.ink },
  day: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: page.pencil, borderBottomWidth: 1, borderBottomColor: page.rule, paddingTop: space.xl, paddingBottom: 5, marginBottom: 5 },
  earlier: { alignItems: 'center' },
  earlierButton: { outlineOffset: 3, minHeight: 48, minWidth: 190, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  earlierText: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  earlierNote: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: page.pencil, textAlign: 'center', marginTop: 6 },
  end: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: page.pencil, textAlign: 'center' },
  emptyTitle: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  emptyText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: page.pencil, marginTop: 2 },
});
