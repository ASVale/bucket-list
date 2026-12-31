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
import { BlankCovers, Covers } from './Covers';
import { Frame, type Room } from './Frame';
import { discover, topicColour } from './look';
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
  if (key === 'new') return { title: 'All lists', note: 'Newest first', filter: {}, empty: 'There are no lists here yet.' };
  if (key === 'for-you') {
    return { title: 'For you', note: 'From the topics you like, newest first', filter: { interests: [...mine] }, empty: 'Nothing in the topics you chose yet.' };
  }
  if (key === 'yours') return { title: 'Published by you', note: 'Newest first', filter: { authorId: 'me' }, empty: 'You haven’t published any of your lists.' };
  const topic = INTERESTS.find(({ id }) => id === key);
  return topic
    ? { title: topic.name, note: 'Newest first', filter: { interests: [topic.id] }, topic: topic.id, empty: 'No lists in this topic yet. Yours could be the first.' }
    : null;
}

/** One part of Discover in full: a topic, what is new, what is yours. */
export function SectionPage({ section: key }: { section: string }) {
  const mine = useSession((state) => state.profile?.interests) ?? NONE;
  const back = useBack('/discover' as Href);
  const section = sectionFor(key, mine);
  const scroller = useRef<ScrollViewInstance>(null);
  return (
    <Frame
      scroller={scroller}
      tint={section?.topic ? topicColour(section.topic) : discover.head}
      head={() => (
        <>
          <BackButton onPress={back} label="Discover" />
          <View style={styles.head}>
            <View style={styles.words}>
              <Text style={styles.title} accessibilityRole="header">{section ? section.title : 'There’s no such topic'}</Text>
              {section ? <Text style={styles.note}>{section.note}</Text> : null}
            </View>
            {section?.topic ? <View style={styles.sticker}><InterestSticker id={section.topic} size={92} /></View> : null}
          </View>
        </>
      )}>
      {(room) => (
        <View style={styles.body}>
          {section ? <Lists section={section} room={room} onTurn={() => scroller.current?.scrollTo({ y: 0, animated: false })} /> : (
            <InkButton label="Back to Discover" onPress={back} />
          )}
        </View>
      )}
    </Frame>
  );
}

function Lists({ section, room, onTurn }: { section: Section; room: Room; onTurn: () => void }) {
  const router = useRouter();
  const pages = usePages(section.filter, room.columns * 4);
  const { lists, shown } = pages;
  return (
    <>
      {lists.status === 'loading' ? <BlankCovers rows={2} label="Fetching the lists" /> : null}
      {lists.status === 'error' && lists.error ? <ProblemSlip error={lists.error} onAgain={() => void lists.refresh()} /> : null}
      {lists.status === 'empty' ? (
        <Stuck>
          <Text style={styles.empty}>{section.empty}</Text>
          <InkButton label="Make a list" onPress={() => router.push('/new')} style={{ marginTop: space.lg }} />
        </Stuck>
      ) : null}
      {lists.status === 'ready' ? (
        <>
          <Covers name="page" lists={shown} width={room.width} onOpen={room.open} opened={room.opened} />
          <Pager pages={pages} onTurn={onTurn} />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.bold, fontSize: 32, lineHeight: 38, letterSpacing: -1, color: colors.ink },
  note: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: discover.soft, marginTop: 2 },
  sticker: { transform: [{ rotate: '5deg' }] },
  body: { marginTop: space.xl },
  empty: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: colors.ink },
});
