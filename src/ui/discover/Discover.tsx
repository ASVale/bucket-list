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
import { Cabinet } from './Cabinet';
import { EnquirySlip } from './Counter';
import { LikesSlip } from './LikesSlip';
import { shop } from './look';
import { shelfHref } from './published';
import { BareShelves, EmptyPlace, Shelves } from './Shelf';
import { Shop, type Room } from './Shop';
import { useFriendsLists } from './useFriendsLists';
import { Pager, usePages } from './usePages';
import { Sign, WallNote } from './Wall';
import { freshFirst, mixed } from './words';

const NONE: readonly string[] = [];
const SETTLE_MS = 280;

/** The Discover tab: a shop where everything on the shelves is a list. */
export function Discover() {
  const [text, setText] = useState('');
  const query = useSettled(text.trim(), SETTLE_MS);
  return (
    <Shop awning>
      {(room) => (
        <>
          <Text style={styles.title} accessibilityRole="header">Discover</Text>
          <Text style={styles.under}>Lists that are ready to take home.</Text>
          <EnquirySlip text={text} onText={setText} />
          {text.trim() ? <Results key={query} query={query} settled={query === text.trim()} room={room} /> : <ShopFloor room={room} />}
        </>
      )}
    </Shop>
  );
}

function ShopFloor({ room }: { room: Room }) {
  const router = useRouter();
  const mine = useSession((state) => state.profile?.interests) ?? NONE;
  const [saying, setSaying] = useState(false);
  const can = useCanMeet();
  return (
    <>
      <ForYou room={room} mine={mine} onLikes={() => setSaying(true)} />
      {saying ? <LikesSlip mine={mine} onClose={() => setSaying(false)} /> : null}

      <Sign title="Every topic has a drawer" />
      <Cabinet width={room.width} mine={mine} onOpen={(topic) => router.push(shelfHref(topic))} />

      {can ? <Friends room={room} /> : null}
      <New room={room} />
      {can ? <Yours room={room} /> : (
        <View style={styles.account}>
          <AccountPrompt reason="Make an account to see what friends are keeping, and to put your own lists out." />
        </View>
      )}
    </>
  );
}

/** The four states of a shelf that is fetched. */
function Stock({ lists, room, rows, waiting, children }: {
  lists: Pick<PagedResource<CommunityListSummary>, 'status' | 'error' | 'refresh'>; room: Room; rows: number; waiting: string; children: ReactNode;
}) {
  if (lists.status === 'loading') return <BareShelves width={room.width} rows={rows} label={waiting} />;
  if (lists.status === 'error' && lists.error) return <ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} />;
  return <>{children}</>;
}

/** Two shelves on a phone, one across an iPad. */
const rowsFor = (columns: number) => (columns > 3 ? 1 : 2);

function ForYou({ room, mine, onLikes }: { room: Room; mine: readonly string[]; onLikes: () => void }) {
  const router = useRouter();
  const chosen = mine.length > 0;
  const lists = useCommunity({ sort: 'new', interests: chosen ? [...mine] : undefined });
  const rows = rowsFor(room.columns);
  const most = room.columns * rows;
  const { items } = lists;
  const shown = useMemo(() => mixed(freshFirst(items), most), [items, most]);
  return (
    <>
      <Sign
        title={chosen ? 'Put out for you' : 'A bit of everything'}
        note={chosen ? 'From the topics you like.' : 'One from this drawer, one from that.'}
        more="See more" moreLabel={chosen ? 'See more put out for you' : 'See more of everything'}
        onMore={() => router.push(shelfHref(chosen ? 'for-you' : 'new'))}
      />
      <Stock lists={lists} room={room} rows={rows} waiting="Putting things out for you">
        {lists.status === 'empty' ? <WallNote>Nothing in the topics you chose yet.</WallNote> : <Shelves name="for-you" lists={shown} width={room.width} onOpen={room.open} opened={room.opened} />}
      </Stock>
      <View style={styles.likes}>
        <TextButton label={chosen ? 'Change what you like' : 'Say what you like'} onPress={onLikes} />
      </View>
    </>
  );
}

function New({ room }: { room: Room }) {
  const router = useRouter();
  const lists = useCommunity({ sort: 'new' });
  const rows = rowsFor(room.columns);
  return (
    <>
      <Sign title="New on the shelves" more="See them all" moreLabel="See every list, newest first" onMore={() => router.push(shelfHref('new'))} />
      <Stock lists={lists} room={room} rows={rows} waiting="Looking for what is new">
        {lists.status === 'empty' ? <WallNote>The shelves are bare today.</WallNote> : (
          <Shelves name="new" lists={lists.items.slice(0, room.columns * rows)} width={room.width} onOpen={room.open} opened={room.opened} />
        )}
      </Stock>
    </>
  );
}

function Friends({ room }: { room: Room }) {
  const router = useRouter();
  const friends = useFriendsLists();
  const { status, lists } = friends;
  return (
    <>
      <Sign title="Friends are doing these" />
      <Stock lists={friends as Pick<PagedResource<CommunityListSummary>, 'status' | 'error' | 'refresh'>} room={room} rows={1} waiting="Asking your friends">
        {status === 'empty' ? (
          <>
            <WallNote>{friends.hasFriends ? 'Your friends aren’t sharing any of these lists at the moment.' : 'Add a friend, and the lists they share turn up here.'}</WallNote>
            {friends.hasFriends ? null : <TextButton label="Add a friend" onPress={() => router.push('/friends/add' as Href)} />}
          </>
        ) : <Shelves name="friends" lists={lists} width={room.width} onOpen={room.open} opened={room.opened} noteFor={friends.noteFor} />}
      </Stock>
    </>
  );
}

function Yours({ room }: { room: Room }) {
  const router = useRouter();
  const lists = useCommunity({ authorId: 'me', sort: 'new' });
  const most = room.columns * 2 - 1;
  const more = lists.items.length > most;
  return (
    <>
      <Sign
        title="Yours, for anyone to take" more={more ? 'See them all' : undefined} moreLabel="See all the lists you have put out"
        onMore={more ? () => router.push(shelfHref('yours')) : undefined}
      />
      <Stock lists={lists} room={room} rows={1} waiting="Finding the lists you have put out">
        <Shelves
          name="yours" lists={lists.items.slice(0, most)} width={room.width} onOpen={room.open} opened={room.opened} noteFor={() => 'by you'}
          extra={<EmptyPlace label="Put one of yours here" text="You see it all before it goes out" onPress={() => router.push('/community/publish' as Href)} />}
        />
      </Stock>
    </>
  );
}

function Results({ query, settled, room }: { query: string; settled: boolean; room: Room }) {
  const router = useRouter();
  const perPage = room.columns * 4;
  const pages = usePages({ search: query }, perPage);
  const createdAt = useSession((state) => state.profile?.createdAt);
  const { lists, shown } = pages;
  if (!settled || lists.status === 'loading') {
    return <View style={styles.results}><BareShelves width={room.width} rows={1} label="Looking along the shelves" /></View>;
  }
  if (lists.status === 'error' && lists.error) {
    return <View style={styles.results}><ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} /></View>;
  }
  if (lists.status === 'empty') {
    return (
      <View style={styles.results}>
        <Stuck tilt={-0.6}>
          <Text style={styles.none} accessibilityRole="header">Nobody has made “{query}” yet</Text>
          <Text style={styles.noneText}>Try another word for it, or be the one who makes it.</Text>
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
      <Sign title={`Found for “${query}”`} note="Newest first." />
      <Shelves name="found" lists={shown} width={room.width} onOpen={room.open} opened={room.opened} />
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
  title: { fontFamily: font.inter.bold, fontSize: 34, lineHeight: 42, letterSpacing: -1.2, color: colors.ink, marginTop: space.xl },
  under: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: shop.onWall, marginBottom: space.lg },
  likes: { marginTop: -space.sm },
  account: { marginTop: space.xl, alignItems: 'center' },
  results: { marginTop: space.xl },
  none: { fontFamily: font.inter.semibold, fontSize: 19, lineHeight: 25, color: colors.ink },
  noneText: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 22, color: colors.pencil, marginTop: 2 },
});
