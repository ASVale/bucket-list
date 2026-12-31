import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { FlatList, StyleSheet, Text, View, type FlatListInstance } from 'react-native';

import type { Collection } from '@/core';
import { PLAIN } from '@/ui/a11y/textScale';

import { DISMISS_ON_DRAG } from '../keyboard';
import { useLarger } from '../shell/larger';
import { space } from '../tokens';
import { EmptyTab } from './EmptyTab';
import { useHome } from './homeStore';
import { ListTile } from './ListTile';
import { HEADING, TILE } from './look';
import type { OpenMenu } from './menu';
import { PaneFoot } from './PaneFoot';
import { bucketSections, inRows } from './sections';

type Row =
  | { key: string; title: string }
  | { key: string; lists: Collection[]; last: boolean };

/** Room round a heading, and under the last row before the next. */
const HEAD = { above: 16, first: 4, line: 23, below: 18 } as const;
const BETWEEN = 28;

export interface PaneProps {
  lists: Collection[];
  archived: Collection[];
  width: number;
  margin: number;
  /** To keep clear at the foot. */
  foot: number;
  /** Lists added since the page was last looked at. */
  arrived: readonly string[];
  onMenu: OpenMenu;
  onArrange: () => void;
  /** Whether anything has gone up under the header. */
  onLifted: (lifted: boolean) => void;
}

/** Your bucket lists: every one the same size, in even rows under broad headings. */
export const BucketPane = memo(function BucketPane({ lists, archived, width, margin, foot, arrived, across, tile, beside, onMenu, onArrange, onLifted }: PaneProps & {
  across: number;
  tile: { width: number; height: number };
  beside: number;
}) {
  const pinned = useHome((state) => state.pinned);
  const { k } = useLarger();
  const page = useRef<FlatListInstance>(null);
  const rows = useMemo(
    () =>
      bucketSections(lists, pinned).flatMap(({ id, title, lists: within }): Row[] => {
        const tiles = inRows(within, across).map((row, at, all): Row => ({ key: `${id}/${row.map((one) => one.id).join()}`, lists: row, last: at === all.length - 1 }));
        return title ? [{ key: id, title }, ...tiles] : tiles;
      }),
    [lists, pinned, across],
  );

  // Somewhere down the page, a new list would not be seen to have come.
  const [newest] = arrived;
  useEffect(() => {
    if (!newest) return;
    let y = 0;
    for (const row of rows) {
      if ('lists' in row) {
        if (row.lists.some(({ id }) => id === newest)) break;
        y += tile.height + (row.last ? BETWEEN : TILE.down);
      } else {
        y += (y ? HEAD.above : HEAD.first) + HEAD.line * k + HEAD.below;
      }
    }
    page.current?.scrollToOffset({ offset: Math.max(0, y - 90), animated: false });
    // Only when it arrives: after that the page is its reader's to scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest]);

  const renderItem = useCallback(
    ({ item, index }: { item: Row; index: number }) =>
      'lists' in item ? (
        <View style={[styles.tiles, { marginBottom: item.last ? BETWEEN : TILE.down }]}>
          {item.lists.map((collection) => (
            <ListTile
              key={collection.id}
              collection={collection}
              width={tile.width}
              height={tile.height}
              beside={beside}
              arrived={arrived.includes(collection.id)}
              onMenu={onMenu}
            />
          ))}
        </View>
      ) : (
        <View style={[styles.head, { marginTop: index === 0 ? HEAD.first : HEAD.above }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={HEADING}>{item.title}</Text>
        </View>
      ),
    [tile.width, tile.height, beside, arrived, onMenu],
  );

  return (
    <FlatList
      ref={page}
      data={rows}
      keyExtractor={keyOf}
      renderItem={renderItem}
      initialNumToRender={7}
      maxToRenderPerBatch={4}
      windowSize={7}
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode={DISMISS_ON_DRAG}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={32}
      onScroll={({ nativeEvent }) => onLifted(nativeEvent.contentOffset.y > 4)}
      style={styles.pane}
      contentContainerStyle={{ paddingTop: space.lg, paddingBottom: foot, paddingHorizontal: margin }}
      ListEmptyComponent={<EmptyTab tab="lookBack" width={width} allArchived={archived.length > 0} />}
      ListFooterComponent={
        <PaneFoot
          lists={lists}
          archived={archived}
          width={width}
          onArrange={onArrange}
          onOpened={() => page.current?.scrollToEnd({ animated: true })}
        />
      }
    />
  );
});

const keyOf = (row: Row) => row.key;

const styles = StyleSheet.create({
  pane: { flex: 1 },
  head: { marginBottom: HEAD.below },
  tiles: { flexDirection: 'row', gap: TILE.across },
});
