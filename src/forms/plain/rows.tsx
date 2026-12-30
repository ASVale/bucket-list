import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AnimatedRef } from 'react-native-reanimated';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';

import type { ItemId, ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { colors, minTouch } from '@/ui/tokens';

import { usePage, usePageState } from './pageStore';
import { Row, RowControl, type RowProps } from './Row';

interface WindowedRowsProps {
  items: ItemView[];
  /** Where the first of `items` sits on the page. */
  top: number;
  /** Leave out the rows before this index (something else is drawing them). */
  start?: number;
  controlFor: (item: ItemView) => RowProps['control'];
}

/** Rows drawn only while they are near the screen. The rest is a known height. */
export const WindowedRows = memo(function WindowedRows({
  items,
  top,
  start = 0,
  controlFor,
}: WindowedRowsProps) {
  const { rowHeight } = usePage().metrics;
  const first = usePageState((state) =>
    Math.max(start, Math.min(items.length, Math.floor((state.from - top) / rowHeight))),
  );
  const last = usePageState((state) =>
    Math.max(0, Math.min(items.length, Math.ceil((state.to - top) / rowHeight))),
  );
  return (
    <View style={{ height: items.length * rowHeight }}>
      {items.slice(first, last).map((item, offset) => (
        <View key={item.id} style={[styles.placed, { top: (first + offset) * rowHeight }]}>
          <Row item={item} control={controlFor(item)} />
        </View>
      ))}
    </View>
  );
});

/** How many rows can be dragged from the start, and how many more at a time. */
const FIRST_BATCH = 24;
const BATCH = 24;
/**
 * How long both sets of rows are kept after a new batch is measured. They look
 * the same, so being generous costs nothing; handing over early shows a gap.
 */
const HANDOVER_MS = 900;

interface SortableRowsProps {
  items: ItemView[];
  /** Where the first of them sits on the page. */
  top: number;
  scrollRef: AnimatedRef<any>;
  onReorder: (order: ItemId[]) => void;
}

/**
 * To-do rows you can drag into order.
 *
 * react-native-sortables mounts (and wires a gesture and a dozen animated
 * values to) every item it is given, so it is never handed the whole list. It
 * gets the rows down to a little past the furthest point the page has come to
 * rest at; anything lower is drawn as ordinary windowed rows until the page
 * stops there. Within its share, rows far from the screen are blank ruled
 * lines. You can always drag up to first place; dragging down reaches the end
 * of the current batch, at least a dozen rows below the screen.
 */
export function SortableRows({ items, top, scrollRef, onReorder }: SortableRowsProps) {
  const { store, metrics } = usePage();
  const { rowHeight } = metrics;
  const [limit, setLimit] = useState(FIRST_BATCH);
  // Rows up to here are drawn by the grid alone. Between here and `limit` both
  // draw them, so nothing blinks while the grid is still laying out a batch.
  const [covered, setCovered] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const consider = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const { to, dragging } = store.getState();
        if (dragging) return;
        const needed = Math.ceil((to - top) / rowHeight);
        setLimit((now) => (needed > now ? Math.ceil(needed / BATCH) * BATCH : now));
      }, 160);
    };
    consider();
    const stop = store.subscribe(consider);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [store, rowHeight, top]);

  const share = useMemo(() => items.slice(0, limit), [items, limit]);

  const handover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(handover.current), []);
  const onMeasured = useCallback((count: number) => {
    clearTimeout(handover.current);
    handover.current = setTimeout(() => setCovered((now) => Math.max(now, count)), HANDOVER_MS);
  }, []);

  const lastIndex = share.length - 1;
  const renderItem = useCallback<SortableGridRenderItem<ItemView>>(
    ({ item, index }) => (
      <SortableSlot
        item={item}
        top={top + index * rowHeight}
        index={index}
        onMeasured={index === lastIndex ? onMeasured : undefined}
      />
    ),
    [lastIndex, onMeasured, top, rowHeight],
  );

  return (
    <View style={styles.above}>
      <WindowedRows items={items} top={top} start={Math.min(covered, share.length)} controlFor={grip} />
      <View style={[styles.placed, { top: 0 }]} pointerEvents="box-none">
        <Sortable.Grid
          columns={1}
          data={share}
          keyExtractor={keyOf}
          renderItem={renderItem}
          customHandle
          scrollableRef={scrollRef}
          overDrag="vertical"
          // Long enough to tell a tap from a grab, short enough not to notice.
          dragActivationDelay={60}
          dragActivationFailOffset={40}
          activeItemScale={1.02}
          activeItemShadowOpacity={0.28}
          inactiveItemOpacity={1}
          activationAnimationDuration={160}
          dropAnimationDuration={200}
          autoScrollActivationOffset={[minTouch + rowHeight, rowHeight]}
          itemEntering={null}
          itemExiting={null}
          onDragStart={({ key }) => {
            haptic.tap();
            // No twin may be left behind under the row being carried.
            setCovered((now) => Math.max(now, share.length));
            store.setState({ dragging: key, circled: null, armed: null });
          }}
          onOrderChange={() => haptic.step()}
          onDragEnd={({ data, fromIndex, toIndex }) => {
            // Let the press that ends the drag go by before taps count again.
            setTimeout(() => store.setState({ dragging: null }), 60);
            if (fromIndex === toIndex) return;
            haptic.thud();
            onReorder([...data, ...items.slice(share.length)].map(keyOf));
          }}
        />
      </View>
    </View>
  );
}

const keyOf = (item: ItemView) => item.id;
const grip = () => 'grip' as const;

interface SortableSlotProps {
  item: ItemView;
  /** Where it sits on the page. */
  top: number;
  index: number;
  /** Given to the last row of a batch: called with the number of rows ready. */
  onMeasured?: (count: number) => void;
}

function SortableSlot({ item, top, index, onMeasured }: SortableSlotProps) {
  const { rowHeight, control } = usePage().metrics;
  const near = usePageState((state) => {
    if (state.dragging === item.id) return true;
    return top + rowHeight > state.from && top < state.to;
  });
  return (
    <View
      style={{ height: rowHeight }}
      onLayout={onMeasured && (() => onMeasured(index + 1))}>
      {near ? (
        <>
          <Row item={item} control="space" />
          <Sortable.Handle style={[styles.handle, { width: control, height: rowHeight }]}>
            <RowControl item={item} grip />
          </Sortable.Handle>
        </>
      ) : (
        <View style={[styles.blank, { height: rowHeight }]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  placed: { position: 'absolute', left: 0, right: 0 },
  // A dragged row passes over the done section, not under it.
  above: { zIndex: 1 },
  handle: { position: 'absolute', right: 0, top: 0 },
  blank: { borderBottomWidth: 1, borderBottomColor: colors.rule },
});
