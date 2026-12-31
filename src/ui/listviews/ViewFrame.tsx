import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ListViewLink } from '@/forms/contract';
import { ChromeButton } from '@/forms/shared/ChromeButton';
import { useStore } from '@/state/store';
import { useList, type ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { MissingCard } from '../sheets/MissingCard';
import { useCloseSheet } from '../sheets/Sheet';
import { fitted, useWordSize } from '../sketch/useWordSize';
import { colors, space, type } from '../tokens';
import { hasMap } from '@/maps/kind';

import { ExampleNote } from './ExampleNote';
import { useListViews } from './useListViews';
import { ViewTabs } from './ViewTabs';

interface ViewFrameProps {
  listId: string;
  view: ListViewLink['id'];
  /** Drawn behind the content: the stock the card is made of. */
  paper?: ReactNode;
  children: (list: ListState) => ReactNode;
}

/**
 * The card a view of a list is drawn on, with the tabs of the others standing
 * up behind it. Handles the list not being loaded, and not being there at all.
 */
export function ViewFrame({ listId, view, paper, children }: ViewFrameProps) {
  const list = useList(listId);
  const hydrated = useStore((state) => state.hydrated);
  const leave = useCloseSheet(undefined);
  return (
    <>
      {/* Turning from card to card, not travelling somewhere. */}
      <Stack.Screen options={{ animation: 'fade' }} />
      <StatusBar style="dark" />
      {list ? (
        <Card list={list} view={view} paper={paper}>
          {children(list)}
        </Card>
      ) : hydrated ? (
        <MissingCard
          eyebrow="Nothing filed here"
          title="This card is blank"
          text="There is no list by that name on this device. It may have been deleted."
          onClose={leave}
        />
      ) : (
        <View style={styles.desk} />
      )}
    </>
  );
}

interface CardProps {
  list: ListState;
  view: ListViewLink['id'];
  paper?: ReactNode;
  children: ReactNode;
}

function Card({ list, view, paper, children }: CardProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scale, large, width } = useWordSize();
  const { collection, items, tracker } = list;
  const views = useListViews(collection.id, view, hasMap({ id: collection.id, items }));
  return (
    <View style={[styles.desk, { paddingTop: insets.top }]}>
      <ViewTabs views={views} current={view} />
      <View style={styles.card}>
        {paper}
        <View style={styles.bar}>
          <ChromeButton
            kind="back"
            color={colors.ink}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace(`/list/${collection.id}`);
            }}
          />
          <Text numberOfLines={1} maxFontSizeMultiplier={fitted(collection.title, type.body, width - 74, scale)} style={styles.title}>
            {collection.title}
          </Text>
        </View>
        {/* In big words it would take half the screen, so the page carries it along instead. */}
        {(view === 'stats' || view === 'timeline') && !large ? <ExampleNote tracker={tracker} /> : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.rule },
  card: { flex: 1, backgroundColor: colors.paper, overflow: 'hidden' },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: 6, paddingRight: space.lg },
  title: {
    flex: 1,
    fontFamily: font.inter.semibold,
    fontSize: type.body,
    color: colors.ink,
    marginLeft: space.xs,
  },
});
