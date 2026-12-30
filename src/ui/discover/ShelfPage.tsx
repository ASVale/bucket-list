import { useRouter, type Href } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { INTERESTS } from '@/core';
import { useSession } from '@/state/session';
import type { CommunityFilter } from '@/state/social';
import { font } from '@/theme/fonts';

import { InterestSticker } from '../onboarding/InterestSticker';
import { InkButton } from '../sketch/buttons';
import { BackButton, ProblemSlip, Stuck, useBack } from '../social/bits';
import { colors, space } from '../tokens';
import { shop } from './look';
import { BareShelves, Shelves } from './Shelf';
import { Shop, type Room } from './Shop';
import { Pager, usePages } from './usePages';

const NONE: readonly string[] = [];

interface Section {
  title: string;
  note: string;
  filter: Omit<CommunityFilter, 'sort'>;
  topic?: string;
  empty: string;
}

function sectionFor(key: string, mine: readonly string[]): Section | null {
  if (key === 'new') return { title: 'Every list', note: 'Newest first.', filter: {}, empty: 'The shelves are bare today.' };
  if (key === 'for-you') {
    return { title: 'Put out for you', note: 'From the topics you like, newest first.', filter: { interests: [...mine] }, empty: 'Nothing in the topics you chose yet.' };
  }
  if (key === 'yours') return { title: 'Yours, for anyone to take', note: 'Newest first.', filter: { authorId: 'me' }, empty: 'You haven’t put any of your lists out.' };
  const topic = INTERESTS.find(({ id }) => id === key);
  return topic
    ? { title: topic.name, note: 'Everything in this drawer, newest first.', filter: { interests: [topic.id] }, topic: topic.id, empty: 'This drawer is empty so far. Yours could be the first list in it.' }
    : null;
}

/** One part of the shop in full: a topic's drawer, what is new, what is yours. */
export function ShelfPage({ shelf }: { shelf: string }) {
  const mine = useSession((state) => state.profile?.interests) ?? NONE;
  const back = useBack('/discover' as Href);
  const section = sectionFor(shelf, mine);
  const scroller = useRef<ScrollViewInstance>(null);
  return (
    <Shop scroller={scroller}>
      {(room) => (
        <>
          <BackButton onPress={back} label="Back" />
          {section ? <Stocked section={section} room={room} onTurn={() => scroller.current?.scrollTo({ y: 0, animated: false })} /> : (
            <Stuck style={{ marginTop: space.xl }}>
              <Text style={styles.title} accessibilityRole="header">There’s no such drawer</Text>
              <InkButton label="Back to the shop" onPress={back} style={{ marginTop: space.lg }} />
            </Stuck>
          )}
        </>
      )}
    </Shop>
  );
}

function Stocked({ section, room, onTurn }: { section: Section; room: Room; onTurn: () => void }) {
  const router = useRouter();
  const pages = usePages(section.filter, room.columns * 4);
  const { lists, shown } = pages;
  return (
    <>
      <View style={styles.head}>
        {section.topic ? <InterestSticker id={section.topic} size={72} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.title} accessibilityRole="header">{section.title}</Text>
          <Text style={styles.note}>{section.note}{pages.page > 0 ? ` Page ${pages.page + 1}.` : ''}</Text>
        </View>
      </View>
      {lists.status === 'loading' ? <BareShelves width={room.width} rows={2} label="Opening the drawer" /> : null}
      {lists.status === 'error' && lists.error ? <ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} /> : null}
      {lists.status === 'empty' ? (
        <Stuck>
          <Text style={styles.empty}>{section.empty}</Text>
          <InkButton label="Make a list" onPress={() => router.push('/new')} style={{ marginTop: space.lg }} />
        </Stuck>
      ) : null}
      {lists.status === 'ready' ? (
        <>
          <Shelves name="page" lists={shown} width={room.width} onOpen={room.open} opened={room.opened} />
          <Pager pages={pages} onTurn={onTurn} />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm, marginBottom: space.xl },
  title: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.8, color: colors.ink },
  note: { fontFamily: font.inter.medium, fontSize: 14.5, lineHeight: 21, color: shop.onWall },
  empty: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: colors.ink },
});
