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
import { colors, space } from '../tokens';
import type { HomeTab } from './homeStore';
import { ListTile } from './ListTile';
import { HEADING, TILE } from './look';
import type { OpenMenu } from './menu';
import type { searchLists } from './search';
import { spineLook } from './spineLook';

/** What a search found, on both tabs at once: the lists by name, and then the things on them. */
export function Found({ text, found, tabOf, across, tile, beside, room, foot, onMenu, onClear }: {
  text: string;
  found: ReturnType<typeof searchLists>;
  tabOf: (listId: string) => HomeTab;
  across: number;
  tile: { width: number; height: number };
  beside: number;
  room: { width: number; margin: number };
  foot: number;
  onMenu: OpenMenu;
  onClear: () => void;
}) {
  const { lines } = useLarger();
  const { lists, hits, more } = found;
  const said = [
    lists.length ? (lists.length === 1 ? '1 list' : `${lists.length} lists`) : null,
    hits.length ? (hits.length + more === 1 ? '1 thing' : `${hits.length + more} things`) : null,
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
      {hits.length > 0 ? (
        <View style={styles.things}>
          <View style={styles.head}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={HEADING}>On your lists</Text>
          </View>
          {hits.map(({ collection, item, done }) => {
            const sort = LIST_SORTS[tabOf(collection.id)].many;
            const { band, body } = spineLook(collection);
            return (
              <Pressable
                key={`${collection.id}/${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, on ${collection.title}, ${sort}${done ? `, ${collection.wording.done}` : ''}`}
                onPress={() => {
                  haptic.tap();
                  openOnList(collection.id, item.id);
                }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={[styles.chip, { backgroundColor: body }]}><View style={[styles.chipBand, { backgroundColor: band }]} /></View>
                <View style={styles.words}>
                  <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(2)} style={[styles.title, done && styles.done]}>{item.title}</Text>
                  <Text maxFontSizeMultiplier={PLAIN} numberOfLines={lines(1)} style={styles.from}>{collection.title}</Text>
                </View>
                <Text maxFontSizeMultiplier={PLAIN} style={styles.sort}>{sort}</Text>
              </Pressable>
            );
          })}
          {more > 0 ? <Text maxFontSizeMultiplier={PLAIN} style={styles.from}>and {more} more. Type a little more to narrow it down.</Text> : null}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.rule },
  pressed: { opacity: 0.6 },
  chip: { width: 26, height: 34, borderRadius: 2, overflow: 'hidden', boxShadow: '1px 2px 4px rgba(50,40,20,0.28)' },
  chipBand: { height: 9 },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  done: { textDecorationLine: 'line-through', textDecorationColor: colors.tickGreen },
  from: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: colors.pencil },
  sort: { flexShrink: 0, fontFamily: font.inter.medium, fontSize: 12.5, lineHeight: 17, color: colors.pencil },
  nothing: { paddingTop: space.sm, gap: space.xs },
  nothingText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: colors.ink },
  back: { alignSelf: 'flex-start' },
});
