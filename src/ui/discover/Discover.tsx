import { useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdSlot } from '@/services/ads';
import type { CommunityListSummary } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useCommunity, type PagedResource } from '@/state/social';
import { font } from '@/theme/fonts';

import { AccountPrompt } from '../onboarding/AccountPrompt';
import { InkButton, TextButton } from '../sketch/buttons';
import { ProblemSlip, Stuck } from '../social/bits';
import { useCanMeet } from '../social/Guest';
import { colors, space } from '../tokens';
import { AddCover, BlankCovers, Covers } from './Covers';
import { Frame, type Room } from './Frame';
import { LikesSlip } from './LikesSlip';
import { discover } from './look';
import { Note, PartHead } from './Parts';
import { sectionHref } from './published';
import { SearchField } from './SearchField';
import { Topics } from './Topics';
import { useFriendsLists } from './useFriendsLists';
import { Pager, usePages } from './usePages';
import { freshFirst, mixed } from './words';

const NONE: readonly string[] = [];
const SETTLE_MS = 280;
/** How many lists there are to slide along on a phone. */
const TO_SLIDE = 8;

/** The Discover tab: search, a few lists for you, and every topic. */
export function Discover() {
  const [text, setText] = useState('');
  const query = useSettled(text.trim(), SETTLE_MS);
  return (
    <Frame
      head={() => (
        <>
          <Text style={styles.title} accessibilityRole="header">Discover</Text>
          <Text style={styles.under}>Ready-made lists you can add to your own.</Text>
          <SearchField text={text} onText={setText} />
        </>
      )}>
      {(room) => (text.trim() ? <Results key={query} query={query} settled={query === text.trim()} room={room} /> : <Browse room={room} />)}
    </Frame>
  );
}

function Browse({ room }: { room: Room }) {
  const router = useRouter();
  const mine = useSession((state) => state.profile?.interests) ?? NONE;
  const [saying, setSaying] = useState(false);
  const can = useCanMeet();
  return (
    <>
      <ForYou room={room} mine={mine} onLikes={saying ? undefined : () => setSaying(true)} />
      {saying ? <LikesSlip mine={mine} onClose={() => setSaying(false)} /> : null}

      <PartHead title="Browse by topic" />
      <Topics width={room.width} mine={mine} onOpen={(topic) => router.push(sectionHref(topic))} />

      {can ? <Friends room={room} /> : null}
      <New room={room} />
      {can ? <Yours room={room} /> : (
        <View style={styles.account}>
          <AccountPrompt reason="Make an account to see your friends’ lists and to publish your own." />
        </View>
      )}
    </>
  );
}

/** The four states of lists that are fetched. */
function Fetched({ lists, room, waiting, children }: {
  lists: Pick<PagedResource<CommunityListSummary>, 'status' | 'error' | 'refresh'>; room: Room; waiting: string; children: ReactNode;
}) {
  if (lists.status === 'loading') return <BlankCovers label={waiting} />;
  if (lists.status === 'error' && lists.error) return <ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} />;
  return <>{children}</>;
}

/** One line of lists: as many as fit across an iPad, a few to slide along on a phone. */
const lineOf = (room: Room) => (room.slides ? TO_SLIDE : room.columns);

function ForYou({ room, mine, onLikes }: { room: Room; mine: readonly string[]; onLikes?: () => void }) {
  const router = useRouter();
  const chosen = mine.length > 0;
  const lists = useCommunity({ sort: 'new', interests: chosen ? [...mine] : undefined });
  const most = lineOf(room);
  const { items } = lists;
  const shown = useMemo(() => mixed(freshFirst(items), most), [items, most]);
  return (
    <>
      <PartHead
        title={chosen ? 'For you' : 'A bit of everything'}
        more="See all" moreLabel={chosen ? 'See all the lists for you' : 'See every list'}
        onMore={() => router.push(sectionHref(chosen ? 'for-you' : 'new'))}
      />
      <Fetched lists={lists} room={room} waiting="Fetching lists for you">
        {lists.status === 'empty' ? <Note>Nothing in the topics you chose yet.</Note> : (
          <Covers name="for-you" lists={shown} width={room.width} slides={room.slides} onOpen={room.open} opened={room.opened} />
        )}
      </Fetched>
      {onLikes ? (
        <View style={styles.likes}>
          <TextButton label={chosen ? 'Change what you like' : 'Choose what you like'} onPress={onLikes} />
        </View>
      ) : null}
    </>
  );
}

function New({ room }: { room: Room }) {
  const router = useRouter();
  const lists = useCommunity({ sort: 'new' });
  return (
    <>
      <PartHead title="Just added" more="See all" moreLabel="See every list, newest first" onMore={() => router.push(sectionHref('new'))} />
      <Fetched lists={lists} room={room} waiting="Fetching the newest lists">
        {lists.status === 'empty' ? <Note>There are no lists here yet.</Note> : (
          <Covers name="new" lists={lists.items.slice(0, lineOf(room))} width={room.width} slides={room.slides} onOpen={room.open} opened={room.opened} />
        )}
      </Fetched>
    </>
  );
}

function Friends({ room }: { room: Room }) {
  const router = useRouter();
  const friends = useFriendsLists();
  const { status, lists } = friends;
  return (
    <>
      <PartHead title="What friends are doing" />
      <Fetched lists={friends as Pick<PagedResource<CommunityListSummary>, 'status' | 'error' | 'refresh'>} room={room} waiting="Fetching your friends’ lists">
        {status === 'empty' ? (
          <>
            <Note>{friends.hasFriends ? 'Your friends aren’t sharing any of these lists at the moment.' : 'Add a friend, and the lists they share turn up here.'}</Note>
            {friends.hasFriends ? null : <TextButton label="Add a friend" onPress={() => router.push('/friends/add' as Href)} />}
          </>
        ) : <Covers name="friends" lists={lists} width={room.width} slides={room.slides} onOpen={room.open} opened={room.opened} noteFor={friends.noteFor} />}
      </Fetched>
    </>
  );
}

function Yours({ room }: { room: Room }) {
  const router = useRouter();
  const lists = useCommunity({ authorId: 'me', sort: 'new' });
  const most = lineOf(room) - 1;
  const more = lists.items.length > most;
  return (
    <>
      <PartHead
        title="Published by you" more={more ? 'See all' : undefined} moreLabel="See all the lists you have published"
        onMore={more ? () => router.push(sectionHref('yours')) : undefined}
      />
      <Fetched lists={lists} room={room} waiting="Fetching the lists you have published">
        <Covers
          name="yours" lists={lists.items.slice(0, most)} width={room.width} slides={room.slides} onOpen={room.open} opened={room.opened} noteFor={() => 'by you'}
          extra={<AddCover label="Publish a list" text="Let anyone copy one of yours" onPress={() => router.push('/community/publish' as Href)} />}
        />
      </Fetched>
    </>
  );
}

function Results({ query, settled, room }: { query: string; settled: boolean; room: Room }) {
  const router = useRouter();
  const pages = usePages({ search: query }, room.columns * 4);
  const createdAt = useSession((state) => state.profile?.createdAt);
  const { lists, shown } = pages;
  if (!settled || lists.status === 'loading') {
    return <View style={styles.results}><BlankCovers label="Searching" /></View>;
  }
  if (lists.status === 'error' && lists.error) {
    return <View style={styles.results}><ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} /></View>;
  }
  if (lists.status === 'empty') {
    return (
      <View style={styles.results}>
        <Stuck tape={false}>
          <Text style={styles.none} accessibilityRole="header">No lists for “{query}”</Text>
          <Text style={styles.noneText}>Try another word for it, or make the list yourself.</Text>
          <InkButton
            label="Make it myself" accessibilityLabel={`Make a list called ${query}`}
            onPress={() => router.push(`/new?title=${encodeURIComponent(query)}` as Href)} style={{ marginTop: space.lg }}
          />
        </Stuck>
      </View>
    );
  }
  return (
    <>
      <PartHead title={`Lists for “${query}”`} note="Newest first" />
      <Covers name="found" lists={shown} width={room.width} onOpen={room.open} opened={room.opened} />
      <Pager pages={pages} />
      <AdSlot placement="discover-results" itemsBefore={shown.length} usingSince={createdAt} />
    </>
  );
}

function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

const styles = StyleSheet.create({
  title: { fontFamily: font.inter.bold, fontSize: 34, lineHeight: 42, letterSpacing: -1.2, color: colors.ink, marginTop: space.sm },
  under: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: discover.soft, marginBottom: space.lg },
  likes: { marginTop: space.sm, marginBottom: -space.sm },
  account: { marginTop: space.xxl, alignItems: 'center' },
  results: { marginTop: space.xl },
  none: { fontFamily: font.inter.semibold, fontSize: 19, lineHeight: 25, color: colors.ink },
  noneText: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 22, color: colors.pencil, marginTop: 2 },
});
