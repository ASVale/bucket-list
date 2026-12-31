import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { DISMISS_ON_DRAG } from '../keyboard';
import { LIST_SORTS } from '../listSorts';
import { useLarger } from '../shell/larger';
import { openOnList } from '../shell/openOnList';
import { TextButton } from '../sketch/buttons';
import { colors, minTouch, space } from '../tokens';
import type { HomeTab } from './homeStore';
import { ListTile } from './ListTile';
import { HEADING, TILE } from './look';
import type { OpenMenu } from './menu';
import { marked, whyOf, type Found as Results, type ItemHit, type ListHits } from './search';
import { spineLook } from './spineLook';

/** A list with more than a few things found shows the first of them, and the rest when asked. */
const FIRST = 3;
const FEW = 4;

/** What a search found, on both tabs at once: the lists by name, and then what is on them. */
export function Found({ text, found, tabOf, across, tile, beside, room, foot, onMenu, onClear }: {
  text: string;
  found: Results;
  tabOf: (listId: string) => HomeTab;
  across: number;
  tile: { width: number; height: number };
  beside: number;
  room: { width: number; margin: number };
  foot: number;
  onMenu: OpenMenu;
  onClear: () => void;
}) {
  const { lists, groups, things, words } = found;
  // Lists opened out, forgotten as soon as something else is typed.
  const [opened, setOpened] = useState<{ text: string; ids: readonly string[] }>({ text, ids: [] });
  const open = opened.text === text ? opened.ids : [];
  const said = [
    lists.length ? (lists.length === 1 ? '1 list' : `${lists.length} lists`) : null,
    things ? (things === 1 ? '1 thing' : `${things} things`) : null,
  ].filter(Boolean).join(' and ');
  const group = (tab: HomeTab) => {
    const within = lists.filter(({ id }) => tabOf(id) === tab);
    return within.length ? <Lists key={tab} tab={tab} lists={within} width={room.width} tile={tile} across={across} beside={beside} onMenu={onMenu} /> : null;
  };
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={DISMISS_ON_DRAG}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: space.lg, paddingBottom: foot, paddingHorizontal: room.margin }}>
      <LiveText style={styles.unseen}>{said ? `Found ${said}` : `Nothing found for ${text}`}</LiveText>
      {group('lookBack')}
      {group('errands')}
      {groups.length > 0 ? (
        <View style={styles.things}>
          {groups.map((one) => (
            <Things
              key={one.collection.id}
              {...one}
              words={words}
              sort={LIST_SORTS[tabOf(one.collection.id)].many}
              all={open.includes(one.collection.id)}
              onAll={() => setOpened({ text, ids: [...open, one.collection.id] })}
            />
          ))}
        </View>
      ) : null}
      {said ? null : (
        <View style={styles.nothing}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.nothingText}>“{text}” is not on any of your lists.</Text>
          <TextButton label="Show every list" onPress={onClear} style={styles.back} />
        </View>
      )}
    </ScrollView>
  );
}

/** The things found on one list, under its name and colour. */
function Things({ collection, hits, words, sort, all, onAll }: ListHits & {
  words: string[];
  sort: string;
  all: boolean;
  onAll: () => void;
}) {
  const { band, body } = spineLook(collection);
  const shown = all || hits.length <= FEW ? hits : hits.slice(0, FIRST);
  return (
    <View style={styles.list}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${collection.title}, ${sort}, ${hits.length} found`}
        style={styles.listHead}>
        <View style={[styles.chip, { backgroundColor: body }]}><View style={[styles.chipBand, { backgroundColor: band }]} /></View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.listName}>{collection.title}</Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.count}>{hits.length}</Text>
      </View>
      {shown.map((hit) => <Thing key={hit.item.id} collection={collection} hit={hit} words={words} />)}
      {shown.length < hits.length ? (
        <TextButton label={`Show all ${hits.length}`} accessibilityLabel={`Show all ${hits.length} on ${collection.title}`} onPress={onAll} style={styles.back} />
      ) : null}
    </View>
  );
}

function Thing({ collection, hit, words }: { collection: Collection; hit: ItemHit; words: string[] }) {
  const { lines } = useLarger();
  const { item, done } = hit;
  const why = whyOf(hit, words);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, on ${collection.title}${why ? `, ${why}` : ''}${done ? `, ${collection.wording.done}` : ''}`}
      onPress={() => {
        haptic.tap();
        openOnList(collection.id, item.id);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(2)} style={[styles.title, done && styles.done]}>
        <Marked text={item.title} words={words} />
      </Text>
      {why ? (
        <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(2)} style={styles.why}>
          <Marked text={why} words={words} />
        </Text>
      ) : null}
    </Pressable>
  );
}

function Marked({ text, words }: { text: string; words: string[] }) {
  return marked(text, words).map((piece, at) => (piece.marked ? <Text key={at} style={styles.mark}>{piece.text}</Text> : piece.text));
}

function Lists({ tab, lists, width, tile, across, beside, onMenu }: {
  tab: HomeTab;
  lists: Collection[];
  width: number;
  tile: { width: number; height: number };
  across: number;
  beside: number;
  onMenu: OpenMenu;
}) {
  return (
    <>
      <View style={styles.head}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={HEADING}>{LIST_SORTS[tab].many}</Text>
      </View>
      <View style={[styles.grid, { width: beside ? undefined : Math.max(width, across * (tile.width + TILE.across)) }]}>
        {lists.map((collection) => (
          <ListTile key={collection.id} collection={collection} width={tile.width} height={tile.height} beside={beside} onMenu={onMenu} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  unseen: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  head: { marginBottom: 18, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: TILE.across, rowGap: TILE.down, marginBottom: 30 },
  things: { maxWidth: 640 },
  list: { marginBottom: 22 },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: 8 },
  listName: { ...HEADING, flexShrink: 1 },
  count: { marginLeft: 'auto', fontFamily: font.inter.medium, fontSize: 14, lineHeight: 19, color: colors.pencil },
  row: { justifyContent: 'center', minHeight: minTouch, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.rule },
  pressed: { opacity: 0.6 },
  chip: { width: 16, height: 22, borderRadius: 2, overflow: 'hidden', boxShadow: '1px 2px 4px rgba(50,40,20,0.28)' },
  chipBand: { height: 6 },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  done: { textDecorationLine: 'line-through', textDecorationColor: colors.tickGreen },
  why: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: colors.pencil },
  mark: { backgroundColor: colors.highlighter, color: colors.ink },
  nothing: { paddingTop: space.sm, gap: space.xs },
  nothingText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: colors.ink },
  back: { alignSelf: 'flex-start' },
});
