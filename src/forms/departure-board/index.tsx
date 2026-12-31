import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedScrollHandler } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PickPool } from '@/core';
import { LiveView } from '@/ui/a11y/Live';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { useRows } from '../engines/rows';
import { pickWords } from '../shared/pickWords';
import { Grain } from '../shared/Grain';
import { haptic } from '../shared/haptics';
import { BoardRow } from './BoardRow';
import { Controls } from './Controls';
import { ArrivalsSign, DockRows, DockSign } from './Dock';
import { FlapCanvas, FlapProvider, useFlaps } from './flaps/FlapOverlay';
import { Header } from './Header';
import { boardMetrics, type Board } from './metrics';
import { colour } from './palette';
import { Readout } from './Readout';
import { RowView } from './RowView';
import { listScene, pickScene, type Entry, type Scene } from './scene';
import { TopSigns } from './TopSigns';
import { useBoardScene } from './useBoardScene';
import { useLanding } from './useLanding';
import { useSpinTicks } from './useSpinTicks';
import { boardWords } from './wording';

/**
 * Countries as an airport departures and arrivals board. One tall board of
 * split-flap rows: swipe a departure right to land it.
 */
export default function DepartureBoard(props: ListFormProps) {
  const insets = useSafeAreaInsets();
  const screen = useStageDimensions();
  const [size, setSize] = useState({ width: screen.width, height: screen.height });
  const { width, height } = size;
  const { top, bottom } = insets;
  const { collection } = props;
  const regions = useMemo(() => collection.items.some((item) => item.group), [collection.items]);
  // The items change with every tick; what the board says does not.
  const { title } = collection;
  const { done, todo, noun } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => boardWords(collection), [title, done, todo, noun]);
  const larger = grown(screen.fontScale, PAINTED);
  const metrics = useMemo(
    () => ({ ...boardMetrics(width, height, { top, bottom }, regions, larger), words }),
    [width, height, top, bottom, regions, larger, words],
  );
  return (
    <View
      style={styles.board}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && (layout.width !== width || layout.height !== height)) {
          setSize({ width: layout.width, height: layout.height });
        }
      }}>
      <FlapProvider metrics={metrics}>
        <Rows {...props} metrics={metrics} />
      </FlapProvider>
    </View>
  );
}

const noop = () => {};

function Rows({ metrics, ...props }: ListFormProps & { metrics: Board }) {
  const { collection, stats, actions } = props;
  const { scrollY, floorY, reduced } = useFlaps();
  const rows = useRows(props, { visibleRows: metrics.dockRows, minDone: metrics.dockRows });
  const { pick, poolSizes, revealPick } = rows;
  const { landing, land, settled: landingSettled } = useLanding(actions.tick);

  const [wanted, setPool] = useState<PickPool>('todo');
  // A pool that has run dry hands over to one that has not.
  const pool = poolSizes[wanted] > 0 ? wanted : poolSizes.todo > 0 ? 'todo' : 'done';

  const pickItem = pick.item;
  const revealed = pick.phase === 'revealed';
  const scene = useMemo<Scene>(
    () =>
      pickItem
        ? pickScene(pickItem, revealed, pick.roll, metrics)
        : listScene(rows.todo.rows, rows.done.rows, landing, metrics),
    [pickItem, revealed, pick.roll, rows.todo.rows, rows.done.rows, landing, metrics],
  );

  const spinning = pick.phase === 'shuffling';
  const stop = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (stop.current && clearTimeout(stop.current)), []);
  const onSettle = useCallback(
    (settledScene: Scene) => {
      landingSettled(settledScene);
      if (settledScene.kind !== 'pick' || !spinning) return;
      const done = () => {
        haptic.thud();
        revealPick();
      };
      if (reduced) stop.current = setTimeout(done, 260);
      else done();
    },
    [landingSettled, reduced, revealPick, spinning],
  );
  const { shown, still } = useBoardScene(scene, metrics, onSettle);
  useSpinTicks(spinning, pick.roll, reduced);

  // The list keeps its own copy while the randomiser has the board.
  const [list, setList] = useState(shown.kind === 'list' ? shown : null);
  if (shown.kind === 'list' && shown !== list) setList(shown);

  const listRef = useRef<FlatList<Entry>>(null);
  const showing = shown.kind;
  useEffect(() => {
    if (showing === 'pick') listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [showing]);

  const arrivalsTop = list?.arrivalsTop ?? Infinity;
  const { listHeight, dockHeight } = metrics;
  const docks = Number.isFinite(arrivalsTop);
  useAnimatedReaction(
    () => docks && arrivalsTop - scrollY.get() > listHeight - dockHeight,
    (docked) => {
      floorY.set(docked ? listHeight - dockHeight : listHeight);
    },
    [arrivalsTop, dockHeight, docks, listHeight],
  );
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  const { openItem, flip, add } = actions;
  const renderItem = useCallback(
    ({ item: entry }: { item: Entry }) => {
      switch (entry.kind) {
        case 'space':
          return <View style={{ height: entry.height }} />;
        case 'sign':
          return (
            <View style={{ height: entry.height, paddingHorizontal: metrics.pad }}>
              <ArrivalsSign
                collection={collection}
                count={rows.done.count}
                metrics={metrics}
              />
            </View>
          );
        case 'row':
          return (
            <BoardRow
              row={entry.row}
              text={entry.text}
              metrics={metrics}
              canLand={still && landing === null}
              onOpen={openItem}
              onLand={land}
            />
          );
        case 'note': {
          const line = <RowView text={entry.text} metrics={metrics} />;
          const words = `${entry.text.name.trim()} ${entry.text.status.trim()}`.toLowerCase();
          return collection.items.length + rows.todo.count + rows.done.count === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add some"
              onPress={add}>
              {line}
            </Pressable>
          ) : (
            <View accessible accessibilityLabel={words}>
              {line}
            </View>
          );
        }
        default:
          return <RowView text={entry.text} metrics={metrics} />;
      }
    },
    [collection, add, land, landing, metrics, openItem, rows.done.count, rows.todo.count, still],
  );

  const scrollTo = (offset: number) => {
    haptic.tap();
    listRef.current?.scrollToOffset({ offset, animated: !reduced });
  };

  return (
    <>
      <Grain opacity={0.07} frequency={0.8} blendMode="srcOver" />
      {/* Read before the rows; the signs are kept over them, and over the flaps. */}
      <Header metrics={metrics} onBack={actions.back} onAdd={actions.add} onFlip={flip} />
      <TopSigns
        collection={collection}
        todo={rows.todo.count}
        done={rows.done.count}
        pick={pick}
        arrivalsTop={arrivalsTop}
        metrics={metrics}
        onTop={() => scrollTo(0)}
      />
      {docks ? (
        <DockSign
          collection={collection}
          count={rows.done.count}
          metrics={metrics}
          onPress={() => scrollTo(arrivalsTop)}
        />
      ) : null}
      {list ? (
        <Animated.FlatList
          ref={listRef}
          data={list.entries}
          keyExtractor={(entry) => entry.key}
          renderItem={renderItem}
          getItemLayout={(data, index) => {
            const entry = data?.[index];
            return { index, length: entry?.height ?? 0, offset: entry?.top ?? 0 };
          }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          scrollEnabled={showing === 'list'}
          accessibilityElementsHidden={showing === 'pick'}
          importantForAccessibility={showing === 'pick' ? 'no-hide-descendants' : 'auto'}
          initialNumToRender={16}
          maxToRenderPerBatch={8}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          style={[styles.list, { top: metrics.listTop, height: listHeight }]}
        />
      ) : null}
      {shown.kind === 'pick' ? (
        <LiveView
          accessible
          accessibilityLabel={
            pickItem && revealed
              ? pickItem.status === 'done'
                ? `${metrics.words.againSign} ${pickItem.title}`
                : `${metrics.words.pickedSign}: ${pickItem.title}`
              : 'Spinning the board'
          }
          style={[
            styles.page,
            {
              top: metrics.listTop,
              height: listHeight,
              paddingTop: metrics.signHeight + metrics.signGap,
            },
          ]}>
          {shown.rows.map((text, index) => (
            <RowView key={index} text={text} metrics={metrics} />
          ))}
        </LiveView>
      ) : null}
      {docks ? <DockRows done={rows.done} metrics={metrics} onOpen={openItem} /> : null}
      <Readout
        collection={collection}
        stats={stats}
        metrics={metrics}
        landable={showing === 'list' && still && landing === null ? props.next : null}
        onLand={(id) => {
          listRef.current?.scrollToOffset({ offset: 0, animated: !reduced });
          land(id);
        }}
      />
      <FlapCanvas />
      <Controls
        metrics={metrics}
        pick={pick}
        pool={pool}
        poolSizes={poolSizes}
        busy={!still || landing !== null}
        onPool={setPool}
        onSpin={() => rows.startPick(pool)}
        onAgain={rows.rerollPick}
        onAccept={rows.acceptPick}
        onOpen={pickItem ? () => openItem(pickItem.id) : noop}
        onDismiss={rows.dismissPick}
        onTogether={
          actions.together &&
          (() => {
            rows.dismissPick();
            actions.together?.();
          })
        }
        onAdd={actions.add}
        pickWords={pickWords(collection)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, backgroundColor: colour.board, overflow: 'hidden' },
  list: { position: 'absolute', left: 0, right: 0 },
  page: {
    position: 'absolute',
    left: 0,
    right: 0,
    overflow: 'hidden',
    backgroundColor: colour.board,
  },
});
