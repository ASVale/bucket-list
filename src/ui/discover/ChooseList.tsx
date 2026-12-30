import { useRouter, type Href } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Collection } from '@/core';
import { useStore } from '@/state/store';
import { useCollections } from '@/state/useList';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { BackButton, Pencilled, Stuck, useBack } from '../social/bits';
import { ListRow, RowText, RowTitle } from '../social/Mini';
import { colors, space, type as size } from '../tokens';
import { shop } from './look';
import { publishHref } from './published';
import { Wall } from './Wall';
import { countLine } from './words';

/** Which of your lists to put out: the ones you made yourself come first. */
export function ChooseList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const back = useBack('/discover' as Href);
  const hydrated = useStore((state) => state.hydrated);
  const meta = useStore((state) => state.meta);
  const trackers = useStore((state) => state.trackers);
  const lists = useCollections();
  const own = lists.filter(({ id }) => meta[id]?.origin === 'own');
  const others = lists.filter(({ id }) => meta[id]?.origin !== 'own');

  const row = (list: Collection, index: number) => {
    const total = list.items.length + (trackers[list.id]?.customItems.length ?? 0);
    // The queue holds everything not done yet.
    const done = trackers[list.id] ? total - trackers[list.id]!.queue.length : 0;
    const line = meta[list.id]?.visibility === 'group' ? 'Kept with a group, so it can’t go out' : total === 0 ? 'Nothing on it yet' : countLine(total, list.wording);
    return (
      <View key={list.id} style={index > 0 && styles.ruled}>
        <ListRow listId={list.id} title={list.title} done={done} total={total} label={`${list.title}. ${line}`} hint="Shows what would go out" onPress={() => router.push(publishHref(list.id))}>
          <RowTitle>{list.title}</RowTitle>
          <RowText>{line}</RowText>
        </ListRow>
      </View>
    );
  };

  return (
    <View style={styles.fill}>
      <Wall />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 72, paddingHorizontal: gutter }}>
        <View style={styles.column}>
          <BackButton onPress={back} />
          <Text style={styles.title} accessibilityRole="header">Which one goes out?</Text>
          <Text style={styles.lead}>Nothing is shared until you have seen exactly what goes, and said so.</Text>
          {!hydrated ? <Pencilled label="Fetching your lists" /> : null}
          {hydrated && own.length === 0 ? (
            <Stuck style={{ marginBottom: space.xl }}>
              <Text style={styles.noteTitle}>You haven’t made one of your own yet</Text>
              <InkButton label="Make a list" onPress={() => router.push('/new')} style={{ marginTop: space.md }} />
            </Stuck>
          ) : null}
          {own.length > 0 ? <View style={styles.sheet}>{own.map(row)}</View> : null}
          {others.length > 0 ? (
            <>
              <Text style={styles.heading} accessibilityRole="header">Lists that came to you ready made</Text>
              <View style={styles.sheet}>{others.map(row)}</View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontFamily: font.inter.bold, fontSize: size.title, lineHeight: 34, letterSpacing: -0.8, color: colors.ink, marginTop: space.md },
  lead: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: shop.onWall, marginTop: 2, marginBottom: space.lg },
  noteTitle: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  heading: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink, marginTop: space.xl, marginBottom: space.sm },
  sheet: { backgroundColor: colors.card, borderRadius: 3, paddingHorizontal: space.md, boxShadow: '2px 5px 10px rgba(40,62,72,0.24)' },
  ruled: { borderTopWidth: 1, borderTopColor: colors.rule },
});
