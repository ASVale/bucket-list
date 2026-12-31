import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { AdSlot } from '@/services/ads';
import type { Activity, PersonCard } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useFeed, useFriends, useGroups, useMyActivity, useRequests, useSuggestions } from '@/state/social';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { openOnList } from '../shell/openOnList';
import { PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { Ask } from './AddFriends';
import { BackButton, Heading, Pencilled, ProblemLine, ProblemSlip, Stuck, SugarPaper, Words } from './bits';
import { FriendChain, useMe } from './Chain';
import { FeedEntry } from './FeedEntry';
import { gather } from './gather';
import { GroupFolder } from './GroupFolder';
import { GroupPage } from './GroupPage';
import { GuestCard, useCanMeet } from './Guest';
import { page } from './look';
import { comparePath, groupPath, personPath, publishedPath, type Selected } from './paths';
import { AddressLine } from './PeoplePage';
import { PersonPage } from './PersonPage';
import { InviteCard, RequestCard } from './Requests';
import { suggestionReason } from './words';
import { WeekStrip } from './WeekStrip';
import { Lined } from '../Lined';
import { LiveText } from '../a11y/Live';
import { BucketLoad, BucketMark } from '../brand/BucketLoad';

type Part = 'lately' | 'people' | 'groups';

/** Breathing room at the foot; the tab bar has already been allowed for. */
const FOOT = 40;

/**
 * Friends. On a phone it is one scrapbook page; on an iPad the book lies open,
 * with everyone on the left and the person or group you picked on the right.
 * `/user/…` and `/group/…` use it too, with something `selected` already.
 */
export function FriendsScreen({ selected: given, onBack }: { selected?: Selected; onBack?: () => void }) {
  const router = useRouter();
  const { size, width } = useLayout();
  const status = useSession((state) => state.status);
  const can = useCanMeet();
  const insets = useSafeAreaInsets();
  const groups = useGroups();
  // `?person=` or `?group=` opens the tab at someone. A new one wins over a pick.
  const asked = useLocalSearchParams<{ person?: string; group?: string }>();
  const askedFor: Selected | null = asked.person ? { person: asked.person } : asked.group ? { group: asked.group } : null;
  const askedKey = askedFor ? JSON.stringify(askedFor) : '';
  const [seen, setSeen] = useState(askedKey);
  const [picked, setPicked] = useState<Selected | null>(askedFor);
  if (askedKey !== seen) {
    setSeen(askedKey);
    if (askedFor) setPicked(askedFor);
  }
  const pick = (next: Selected | null) => {
    setPicked(next);
    if (askedKey) router.setParams({ person: undefined, group: undefined });
  };
  const regular = size === 'regular';
  const routed = given !== undefined;

  const first = groups.data?.find((group) => group.myRole !== 'invited');
  const selected: Selected | null = given ?? picked ?? (regular && first ? { group: first.id } : null);

  const open = (next: Selected) => {
    const href = 'person' in next ? personPath(next.person) : groupPath(next.group);
    if (!regular) router.push(href);
    else if (routed) router.replace(href);
    else pick(next);
  };
  const onPerson = (person: PersonCard) => open({ person: person.id });

  if (status === 'loading') {
    return <View style={styles.fill}><SugarPaper /><BucketLoad label="Finding your friends" quiet size={112} style={styles.fill} /></View>;
  }
  if (!can) {
    return (
      <View style={styles.fill}>
        <SugarPaper />
        <ScrollView contentContainerStyle={[styles.guest, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + FOOT }]}>
          <View style={{ width: '100%', maxWidth: 460 }}>
            {onBack ? <BackButton onPress={onBack} /> : <Text style={styles.title}>Friends</Text>}
            <View style={{ height: space.xl }} />
            <GuestCard />
          </View>
        </ScrollView>
      </View>
    );
  }

  const detail = !selected ? null : 'person' in selected ? (
    <PersonPage key={selected.person} id={selected.person} onPerson={onPerson} onGroup={(id) => open({ group: id })} onBack={regular ? undefined : onBack} />
  ) : (
    <GroupPage
      key={selected.group} id={selected.group} onPerson={onPerson} onBack={regular ? undefined : onBack}
      onGone={() => (routed ? router.replace('/friends' as Href) : pick(null))}
    />
  );
  if (!regular) return routed ? detail : <Everyone inset={size === 'medium' ? 28 : width < 360 ? 16 : 20} onPerson={onPerson} open={open} />;
  return (
    <View style={styles.spread}>
      <View style={width >= 1100 ? styles.leftWide : styles.left}>
        <Everyone inset={width >= 1100 ? 28 : 20} onPerson={onPerson} open={open} selected={selected} onBack={onBack} pane />
      </View>
      <View style={styles.fill}>
        {detail ?? <Quiet />}
        <View pointerEvents="none" style={styles.gutter} />
      </View>
    </View>
  );
}

/** The right-hand page when there is nobody and nothing to show on it. */
function Quiet() {
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <Text style={styles.quiet}>Pick someone, or a group, and they’ll be here.</Text>
    </View>
  );
}

/** Everyone: the chain of dolls, then the news, the address book or the groups. */
function Everyone({ inset, onPerson, open, selected, onBack, pane = false }: {
  inset: number; onPerson: (person: PersonCard) => void; open: (next: Selected) => void; selected?: Selected | null; onBack?: () => void; pane?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const friends = useFriends();
  const requests = useRequests();
  const groups = useGroups();
  const [part, setPart] = useState<Part>('lately');
  const waiting = requests.data?.received ?? [];
  const invited = (groups.data ?? []).filter((group) => group.myRole === 'invited');
  const { width } = useLayout();
  const add = () => router.push('/friends/add' as Href);
  // What stops one of these loading usually stops them all.
  const again = () => void Promise.all([friends.refresh(), requests.refresh(), groups.refresh()]);
  const person = selected && 'person' in selected ? selected.person : undefined;

  const post = part !== 'groups' && waiting.length > 0 ? (
    <View style={styles.post}>
      {waiting.map((request) => <RequestCard key={request.person.id} request={request} onPerson={onPerson} />)}
    </View>
  ) : null;
  const invites = part !== 'people' && invited.length > 0 ? (
    <View style={styles.post}>
      {invited.map((group) => <InviteCard key={group.id} group={group} onJoined={(id) => open({ group: id })} />)}
    </View>
  ) : null;

  const head = (
    <View>
      {onBack ? <BackButton onPress={onBack} /> : null}
      <Text style={styles.title} accessibilityRole="header">Friends</Text>
      {flags.demoBackend ? <Text style={styles.demo}>Preview: the people here are made up</Text> : null}
      <View style={{ minHeight: 132, marginTop: space.md }}>
        <FriendChain friends={friends.data ?? []} onPerson={onPerson} onAdd={add} selected={person} inset={inset} />
      </View>
      <Words<Part>
        label="Friends pages" value={part} onChange={setPart}
        options={[{ id: 'lately', label: 'Lately' }, { id: 'people', label: 'People', count: waiting.length }, { id: 'groups', label: 'Groups', count: invited.length }]}
      />
      {post}
      {invites}
    </View>
  );
  const pad = {
    paddingTop: insets.top + space.lg,
    paddingBottom: insets.bottom + (pane ? space.xxl : FOOT),
    paddingHorizontal: inset,
  };
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <View style={styles.centre}>
        {part === 'lately' ? <Lately head={head} pad={pad} again={again} onPerson={onPerson} small={pane && width < 1100} noFriends={friends.status === 'empty'} />
          : part === 'people' ? <People head={head} pad={pad} again={again} onPerson={onPerson} selected={person} />
          : <Groups head={head} pad={pad} again={again} open={open} selected={selected && 'group' in selected ? selected.group : undefined} />}
      </View>
    </View>
  );
}

type Pad = { paddingTop: number; paddingBottom: number; paddingHorizontal: number };

function Lately({ head, pad, again, onPerson, small, noFriends }: { head: ReactElement; pad: Pad; again: () => void; onPerson: (person: PersonCard) => void; small: boolean; noFriends: boolean }) {
  const router = useRouter();
  const feed = useFeed();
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
    <FlatList
      data={rows}
      keyExtractor={(row) => row.id}
      style={STAY_PUT}
      contentContainerStyle={pad}
      initialNumToRender={7}
      // Pages come by hand and are few; letting rows go makes a browser jump when one is added.
      disableVirtualization={Platform.OS === 'web'}
      maxToRenderPerBatch={60}
      windowSize={21}
      refreshControl={<RefreshControl refreshing={feed.refreshing} onRefresh={() => void feed.refresh()} tintColor={colors.pencil} />}
      ListHeaderComponent={
        <>
          {head}
          {feed.items.length > 0 ? <View style={{ marginTop: space.md }}><WeekStrip feed={feed.items} /></View> : null}
          {feed.error && feed.items.length > 0 ? <ProblemLine error={feed.error} /> : null}
        </>
      }
      ListEmptyComponent={
        <View style={{ marginTop: space.lg }}>
          {feed.status === 'loading' ? <Pencilled label="Finding out what they’ve been up to" rows={4} height={96} />
            : feed.status === 'error' && feed.error ? <ProblemSlip error={feed.error} onAgain={() => {
                again();
                void feed.refresh();
              }} />
            : noFriends ? <Inviting />
            : (
              <Stuck tilt={-0.8}>
                <Text style={styles.emptyTitle}>All quiet</Text>
                <Text style={styles.emptyText}>None of your friends has ticked anything lately, or they keep it to themselves. You could go first.</Text>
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
  );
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
          <Text style={styles.earlierText}>{loading ? 'Turning back…' : 'Earlier news'}</Text>
        </Pressable>
      ) : (
        <View ref={end} tabIndex={-1} style={styles.earlierButton}>
          <Text style={styles.end}>That’s the first page of the book.</Text>
        </View>
      )}
      <LiveText arrives={false} style={styles.earlierNote}>
        {failed ? 'That page would not turn. Try again.' : pressed && !loading ? `Back as far as ${dayMonthYear(oldest)}` : ' '}
      </LiveText>
    </View>
  );
}

/**
 * A browser holds on to whatever has focus when a page grows, which would carry
 * the reader down past everything just added. This leaves the page where it is.
 */
const STAY_PUT = (Platform.OS === 'web' ? { overflowAnchor: 'none' } : null) as ViewStyle | null;

/** No friends yet: not an empty box but three people worth asking. */
function Inviting() {
  const router = useRouter();
  const suggestions = useSuggestions();
  return (
    <Stuck>
      <Text style={styles.emptyTitle} accessibilityRole="header">The chain starts with you</Text>
      <Text style={styles.emptyText}>Add someone and this page fills with what they’ve been up to. Lists can be kept together, too.</Text>
      {(suggestions.data ?? []).slice(0, 3).map(({ person, mutualFriends, sharedInterests }) => (
        <View key={person.id} style={styles.suggestion}>
          <View style={{ flex: 1 }}>
            <Lined style={styles.suggestionName} numberOfLines={1}>{person.displayName}</Lined>
            <Lined style={styles.suggestionWhy} numberOfLines={3}>@{person.username}. {suggestionReason(mutualFriends.map((one) => one.displayName), sharedInterests)}</Lined>
          </View>
          <Ask person={person} />
        </View>
      ))}
      <PencilButton label="Find someone I know" onPress={() => router.push('/friends/add' as Href)} style={{ marginTop: space.lg }} />
    </Stuck>
  );
}

function People({ head, pad, again, onPerson, selected }: { head: ReactElement; pad: Pad; again: () => void; onPerson: (person: PersonCard) => void; selected?: string }) {
  const router = useRouter();
  const friends = useFriends();
  const requests = useRequests();
  const sent = requests.data?.sent.length ?? 0;
  const people = friends.data ?? [];
  const letterOf = (person?: PersonCard) => person?.displayName.charAt(0).toUpperCase();
  return (
    <FlatList
      data={people}
      keyExtractor={(person) => person.id}
      extraData={selected}
      contentContainerStyle={pad}
      refreshControl={<RefreshControl refreshing={friends.refreshing} onRefresh={() => void Promise.all([friends.refresh(), requests.refresh()])} tintColor={colors.pencil} />}
      ListHeaderComponent={<>{head}<View style={{ height: space.lg }} /></>}
      ListEmptyComponent={
        friends.status === 'loading' ? <Pencilled label="Opening the address book" rows={4} height={72} />
          : friends.status === 'error' && friends.error ? <ProblemSlip error={friends.error} onAgain={again} />
          : <Inviting />
      }
      renderItem={({ item, index }) => (
        <AddressLine
          person={item} selected={selected === item.id} onPress={onPerson} last={index === people.length - 1}
          letter={letterOf(item) === letterOf(people[index - 1]) ? undefined : letterOf(item)}
        />
      )}
      ListFooterComponent={
        <View style={{ marginTop: space.lg }}>
          <PencilButton label="Add a friend" onPress={() => router.push('/friends/add' as Href)} />
          <View style={styles.links}>
            {sent > 0 ? <TextButton label={sent === 1 ? '1 request you’ve sent' : `${sent} requests you’ve sent`} onPress={() => router.push('/friends/add' as Href)} /> : null}
            <TextButton label="People you’ve blocked" onPress={() => router.push('/friends/blocked' as Href)} />
          </View>
        </View>
      }
    />
  );
}

function Groups({ head, pad, again, open, selected }: { head: ReactElement; pad: Pad; again: () => void; open: (next: Selected) => void; selected?: string }) {
  const router = useRouter();
  const groups = useGroups();
  const me = useMe();
  const inside = (groups.data ?? []).filter((group) => group.myRole !== 'invited');
  return (
    <ScrollView
      contentContainerStyle={pad}
      refreshControl={<RefreshControl refreshing={groups.refreshing} onRefresh={() => void groups.refresh()} tintColor={colors.pencil} />}>
      {head}
      <View style={{ height: space.md }} />
      {groups.status === 'loading' ? <Pencilled label="Finding your groups" rows={2} height={130} /> : null}
      {groups.error && !groups.data ? <ProblemSlip error={groups.error} onAgain={again} /> : null}
      {inside.length > 0 ? <Heading>Your folders</Heading> : null}
      {inside.map((group) => <GroupFolder key={group.id} group={group} selected={selected === group.id} onPress={() => open({ group: group.id })} />)}
      {groups.data && inside.length === 0 ? (
        <Stuck tilt={-0.7} style={{ marginBottom: space.xl }}>
          <Text style={styles.emptyTitle}>A folder for two, or twenty</Text>
          <Text style={styles.emptyText}>A group keeps lists together: films with your sister, pubs with the Sunday lot. Everyone ticks, and each tick says who.</Text>
        </Stuck>
      ) : null}
      {groups.data && me ? <PencilButton label="Start a group" onPress={() => router.push('/group/new' as Href)} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centre: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  spread: { flex: 1, flexDirection: 'row', backgroundColor: page.paper },
  left: { width: '47%' },
  leftWide: { width: '42%', maxWidth: 480 },
  // The fold down the middle of the open book.
  gutter: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(70,44,28,0.28)', boxShadow: '0px 0px 26px 9px rgba(70,44,28,0.2)' },
  quiet: { marginTop: '45%', textAlign: 'center', fontFamily: font.inter.regular, fontSize: 16, color: page.pencil, paddingHorizontal: 32 },
  guest: { alignItems: 'center', paddingHorizontal: 24 },
  title: { fontFamily: font.inter.bold, fontSize: 32, lineHeight: 39, letterSpacing: -1.2, color: colors.ink },
  demo: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 17, color: page.pencil },
  post: { marginTop: space.xs },
  day: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: page.pencil, borderBottomWidth: 1, borderBottomColor: page.rule, paddingTop: space.xl, paddingBottom: 5, marginBottom: 5 },
  earlier: { alignItems: 'center' },
  earlierButton: { outlineOffset: 3, minHeight: 48, minWidth: 190, paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center' },
  earlierText: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  earlierNote: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: page.pencil, textAlign: 'center', marginTop: 6 },
  end: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: page.pencil, textAlign: 'center' },
  emptyTitle: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  emptyText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: page.pencil, marginTop: 2 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 66, borderTopWidth: 1, borderTopColor: colors.rule, marginTop: space.sm, paddingTop: space.sm },
  suggestionName: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  suggestionWhy: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18.5, color: page.pencil },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, marginTop: space.sm },
});
