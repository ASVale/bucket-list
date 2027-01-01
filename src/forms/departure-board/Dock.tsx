import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { Collection } from '@/core';

import type { Row, RowSection } from '../engines/rows';
import { dayMonthYear } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { useFlaps } from './flaps/FlapOverlay';
import { LiveStrip } from './flaps/LiveStrip';
import { capital } from '../words';
import type { Board, BoardMetrics } from './metrics';
import { colour } from './palette';
import { itemText, rowText } from './scene';
import { Sign } from './Signs';

interface DockProps {
  done: RowSection;
  metrics: Board;
  onOpen: (id: string) => void;
}

/** Shown while the real Arrivals sign is still below the window. */
export function useDockStyle(metrics: BoardMetrics) {
  const { floorY } = useFlaps();
  const { listHeight } = metrics;
  return useAnimatedStyle(() => {
    const on = floorY.get() < listHeight;
    return { opacity: on ? 1 : 0, transform: [{ translateY: on ? 0 : 4000 }] };
  });
}

/**
 * The latest arrivals, held at the foot of the list so that both halves of
 * the board are always in view. It sits exactly where the real section will
 * scroll to, so when that arrives the one replaces the other unseen.
 */
export function DockRows({ done, metrics, onOpen }: DockProps) {
  const { listTop, listHeight, dockHeight, dockRows, signHeight, signGap, width } = metrics;
  const { rowHeight } = metrics;
  const top = listTop + listHeight - dockHeight;
  const shownStyle = useDockStyle(metrics);
  return (
    <Animated.View
      style={[
        styles.dock,
        // Past the end of the list, so that no sliver of a row shows beneath.
        { top, width, height: dockHeight + 2, paddingTop: signHeight + signGap },
        shownStyle,
      ]}>
      {Array.from({ length: dockRows }, (_, index) => (
        <DockRow
          key={index}
          row={done.rows[index]}
          empty={index === 0 && done.count === 0}
          y={top + signHeight + signGap + index * rowHeight}
          metrics={metrics}
          onOpen={onOpen}
        />
      ))}
    </Animated.View>
  );
}

function DockRow({
  row,
  empty,
  y,
  metrics,
  onOpen,
}: {
  row: Row | undefined;
  empty: boolean;
  y: number;
  metrics: Board;
  onOpen: (id: string) => void;
}) {
  const { floorY } = useFlaps();
  const { pad, name, status, statusX, regionX, regionCells, rowHeight, width, listHeight, words } = metrics;
  const text = row
    ? itemText(row, null, metrics)
    : empty
      ? rowText(metrics, ...words.flaps.none, 'someday')
      : rowText(metrics, '');
  const visible = () => floorY.get() < listHeight;
  const nameTop = (rowHeight - name.height) / 2;
  const statusTop = (rowHeight - status.height) / 2;
  return (
    <Pressable
      disabled={!row}
      accessibilityRole={row ? 'button' : undefined}
      accessibilityLabel={
        row ? `${row.item.title}, ${words.landed} ${dayMonthYear(row.item.doneAt)}` : `Nothing ${words.landed} yet`
      }
      onPress={() => {
        if (!row) return;
        haptic.tap();
        onOpen(row.id);
      }}
      style={{ height: rowHeight }}>
      <View
        style={[
          styles.slot,
          {
            left: pad - 4,
            width: width - pad * 2 + 8,
            top: nameTop - 2.5,
            height: name.height + 5,
          },
        ]}
      />
      <LiveStrip
        text={text.name}
        tone="white"
        size={name}
        scale="big"
        raw={text.raw}
        x={pad}
        y={y + nameTop}
        visible={visible}
        style={{ position: 'absolute', left: pad, top: nameTop }}
      />
      {regionCells ? (
        <LiveStrip
          text={text.region}
          tone="white"
          size={status}
          scale="small"
          x={regionX}
          y={y + statusTop}
          visible={visible}
          delay={30}
          style={{ position: 'absolute', left: regionX, top: statusTop }}
        />
      ) : null}
      <LiveStrip
        text={text.status}
        tone={text.tone}
        size={status}
        scale="small"
        x={statusX}
        y={y + statusTop}
        visible={visible}
        delay={60}
        style={{ position: 'absolute', left: statusX, top: statusTop }}
      />
    </Pressable>
  );
}

/** The docked sign, drawn above the turning flaps. Tap to go to Arrivals. */
export function DockSign({
  collection,
  count,
  metrics,
  onPress,
}: {
  collection: Collection;
  count: number;
  metrics: Board;
  onPress: () => void;
}) {
  const { listTop, listHeight, dockHeight, pad, signHeight, signGap, width } = metrics;
  const shownStyle = useDockStyle(metrics);
  return (
    <Animated.View
      style={[
        styles.dock,
        {
          top: listTop + listHeight - dockHeight,
          width,
          height: signHeight + signGap,
          paddingHorizontal: pad,
          // Over the flaps, though it comes before the list.
          zIndex: 1,
        },
        shownStyle,
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={`Scrolls to ${metrics.words.doneSign}`}
        onPress={onPress}>
        <ArrivalsSign collection={collection} count={count} metrics={metrics} />
      </Pressable>
    </Animated.View>
  );
}

export function ArrivalsSign({
  collection,
  count,
  metrics,
}: {
  collection: Collection;
  count: number;
  metrics: Board;
}) {
  const { doneSign, landed } = metrics.words;
  const Done = capital(collection.wording.done);
  return (
    <Sign
      kind="arrivals"
      title={doneSign}
      detail={doneSign === Done ? collection.title : Done}
      count={`${count} ${landed}`}
      height={metrics.signHeight}
      trains={metrics.words.trains}
      grown={metrics.grown}
    />
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, backgroundColor: colour.board },
  slot: {
    position: 'absolute',
    borderRadius: 4,
    backgroundColor: colour.slot,
    borderBottomWidth: 1,
    borderBottomColor: '#232327',
  },
});
