import { memo, useCallback, useMemo, useRef } from 'react';
import { FlatList, ScrollView, StyleSheet, View, type FlatListInstance, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import type { Collection } from '@/core';

import { DISMISS_ON_DRAG } from '../keyboard';
import { space } from '../tokens';
import type { PaneProps } from './BucketPane';
import { EmptyTab } from './EmptyTab';
import { ErrandBlock } from './ErrandBlock';
import { useHome } from './homeStore';
import { FEW } from './look';
import { PaneFoot } from './PaneFoot';
import { errandOrder } from './sections';
import type { SlipWords } from './Slip';

const BETWEEN = 20;
/** As wide as one is on a phone or a little over: rows of a few words, any wider, are mostly gap. */
const WIDEST = 460;

/** Your errands: each list on its own paper, its next few things ready to be ticked. */
export const ErrandsPane = memo(function ErrandsPane({ lists, archived, width, margin, foot, arrived, onMenu, onArrange, onLifted, onSlip }: PaneProps & {
  onSlip: (slip: SlipWords) => void;
}) {
  const pinned = useHome((state) => state.pinned);
  const reduced = useReducedMotion();
  const ordered = useMemo(() => errandOrder(lists, pinned), [lists, pinned]);
  const flat = useRef<FlatListInstance>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const columns = width >= 620 && ordered.length > 1 ? 2 : 1;

  const block = useCallback(
    (collection: Collection) => (
      <Animated.View
        key={collection.id}
        entering={arrived.includes(collection.id) && !reduced ? FadeInDown.duration(320) : undefined}
        style={styles.block}>
        <ErrandBlock collection={collection} few={FEW} onMenu={onMenu} onSlip={onSlip} />
      </Animated.View>
    ),
    [arrived, reduced, onMenu, onSlip],
  );

  const shared = {
    showsVerticalScrollIndicator: false,
    keyboardDismissMode: DISMISS_ON_DRAG,
    keyboardShouldPersistTaps: 'handled',
    automaticallyAdjustKeyboardInsets: true,
    scrollEventThrottle: 32,
    onScroll: ({ nativeEvent }: { nativeEvent: { contentOffset: { y: number } } }) => onLifted(nativeEvent.contentOffset.y > 4),
    style: styles.pane,
    contentContainerStyle: { paddingTop: space.lg + 4, paddingBottom: foot, paddingHorizontal: margin },
  } as const;
  const footer = (
    <PaneFoot
      lists={lists}
      archived={archived}
      width={width}
      onArrange={onArrange}
      onOpened={() => (columns === 2 ? scroll : flat).current?.scrollToEnd({ animated: true })}
    />
  );

  if (columns === 2) {
    // Side by side, each as tall as it is: one below another in two columns, taken in turn.
    return (
      <ScrollView ref={scroll} {...shared}>
        <View style={styles.columns}>
          {[0, 1].map((column) => (
            <View key={column} style={styles.column}>{ordered.filter((_, at) => at % 2 === column).map(block)}</View>
          ))}
        </View>
        {footer}
      </ScrollView>
    );
  }
  return (
    <FlatList
      ref={flat}
      {...shared}
      data={ordered}
      keyExtractor={keyOf}
      renderItem={({ item }) => <View style={styles.one}>{block(item)}</View>}
      initialNumToRender={4}
      maxToRenderPerBatch={2}
      windowSize={7}
      removeClippedSubviews={false}
      ListEmptyComponent={<EmptyTab tab="errands" width={width} allArchived={archived.length > 0} />}
      ListFooterComponent={footer}
    />
  );
});

const keyOf = (list: Collection) => list.id;

const styles = StyleSheet.create({
  pane: { flex: 1 },
  one: { maxWidth: WIDEST },
  block: { marginBottom: BETWEEN },
  columns: { flexDirection: 'row', gap: space.xl },
  column: { flex: 1, minWidth: 0 },
});
