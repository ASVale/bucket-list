import { memo, useCallback, useImperativeHandle, useMemo, useRef, type ReactNode, type Ref } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { ItemId } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { dayMonthYear, score } from '../shared/dates';
import type { Metrics } from './metrics';
import { C } from './palette';
import type { ListHandle, Nudge } from './Pile';
import { BookEnd, Hourglass, Mug, Owl, Plant } from './room/Things';
import { Plate } from './room/Table';
import { Wood } from './room/Wood';
import { runOf, seedOf } from './seed';
import { objectFor, shelfHeight, sink, type ShelfRow, type Stood } from './shelves';
import { Upright } from './Spine';

export interface BookcaseProps {
  rows: ShelfRow[];
  m: Metrics;
  head: number;
  header: ReactNode;
  footer: ReactNode;
  outId: ItemId | null;
  /** "Read". */
  done: string;
  undated: string;
  finished(date: string): string;
  nudge: Nudge;
  ref: Ref<ListHandle>;
  nodes: Map<ItemId, ViewInstance>;
  onScroll(y: number): void;
  onTake(id: ItemId, event: GestureResponderEvent, tilt: number): void;
}

/** What has been read, stood up: a bookcase as long as it has to be. */
export function Bookcase(props: BookcaseProps) {
  const { rows, m, head, header, footer, outId, done, undated, finished, nudge, ref, nodes, onScroll, onTake } = props;
  const list = useRef<FlatList<ShelfRow>>(null);
  useImperativeHandle(ref, () => ({
    toOffset: (offset, animated = true) => list.current?.scrollToOffset({ offset: Math.max(0, offset), animated }),
  }), []);
  const tall = shelfHeight(m);
  const place = useCallback((_: unknown, index: number) => ({ index, offset: head + tall * index, length: tall }), [head, tall]);
  const draw = useCallback(
    ({ item: row, index }: { item: ShelfRow; index: number }) => (
      <Shelf
        row={row} m={m} seed={index} outId={row.books.some(({ item }) => item.id === outId) ? outId : null}
        done={done} undated={undated}
        finished={finished} nudge={nudge} nodes={nodes} onTake={onTake}
      />
    ),
    [m, outId, done, undated, finished, nudge, nodes, onTake],
  );
  const above = useMemo(
    () => (
      <View style={{ height: head }}>
        {header}
        {/* The top of the case. */}
        <View style={{ position: 'absolute', left: m.shelf.x - 4, bottom: 0, borderRadius: 2, overflow: 'hidden' }}><Wood width={m.shelf.width + 8} height={13} seed={71} /></View>
      </View>
    ),
    [head, header, m],
  );
  return (
    <FlatList
      ref={list}
      data={rows}
      keyExtractor={(row) => row.id}
      renderItem={draw}
      getItemLayout={place}
      extraData={outId}
      ListHeaderComponent={above}
      ListFooterComponent={footer as React.ReactElement}
      initialNumToRender={Math.ceil(m.height / tall)}
      maxToRenderPerBatch={3}
      windowSize={5}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={(event) => onScroll(event.nativeEvent.contentOffset.y)}
      style={{ position: 'absolute', left: 0, right: 0, top: m.listTop, bottom: 0 }}
    />
  );
}

const SIDE = 11;
const PLATE_ROOM = 156;

const Shelf = memo(function Shelf({ row, m, seed, outId, done, undated, finished, nudge, nodes, onTake }: {
  row: ShelfRow;
  m: Metrics;
  seed: number;
  outId: ItemId | null;
} & Pick<BookcaseProps, 'done' | 'undated' | 'finished' | 'nudge' | 'nodes' | 'onTake'>) {
  const { width, x, board, tall, flag } = m.shelf;
  const all = shelfHeight(m);
  const inside = tall + flag;
  return (
    <View style={{ height: all }}>
      <View style={{ position: 'absolute', left: x, top: 0, width, height: all, backgroundColor: '#0F191E' }}>
        {/* The back of the case, boarded, and dark up under the shelf above. */}
        <Svg width={width} height={inside} style={styles.all}>
          <Path d={Array.from({ length: Math.ceil(width / 46) }, (_, at) => `M${at * 46 + 20} 0V${inside}`).join('')} stroke="#000" strokeOpacity={0.4} strokeWidth={1.4} />
          <Path d={Array.from({ length: Math.ceil(width / 46) }, (_, at) => `M${at * 46 + 21.4} 0V${inside}`).join('')} stroke="#FFF0CC" strokeOpacity={0.05} strokeWidth={1} />
          <Path d={`M0 0H${width}V13H0Z`} fill="#000" opacity={0.5} />
          <Path d={`M0 13H${width}V26H0Z`} fill="#000" opacity={0.25} />
          <Path d={`M${SIDE} 0h16V${inside}h-16Z`} fill="#000" opacity={0.26} />
        </Svg>
        <View style={{ position: 'absolute', left: 0, top: 0 }}><Wood width={SIDE} height={all} seed={7 + (seed % 5)} upright edge={false} dark={0.1} /></View>
        <View style={{ position: 'absolute', right: 0, top: 0 }}><Wood width={SIDE} height={all} seed={17 + (seed % 5)} upright edge={false} dark={0.3} /></View>
        <View style={{ position: 'absolute', left: 0, top: inside }}><Wood width={width} height={board} seed={31 + (seed % 7)} knot={seed % 3 === 1} /></View>
      </View>
      {row.years.map((one) => (
        <Plate key={one.year} text={`${one.year ? `${done} · ${one.year}` : undated} · ${one.count}`} x={x + one.x + 8} y={inside - 1} width={PLATE_ROOM} centred={false} />
      ))}
      <Thing row={row} left={x} foot={inside} />
      {row.books.map((one) => (
        <OnShelf key={one.item.id} one={one} m={m} away={one.item.id === outId} finished={finished} nudge={nudge} nodes={nodes} onTake={onTake} />
      ))}
    </View>
  );
});

/** Something to keep the last one up, where there is room for it. */
function Thing({ row, left, foot }: { row: ShelfRow; left: number; foot: number }) {
  const { x, width, seed } = row.spare;
  const kind = objectFor(seed, width);
  if (!kind) return null;
  const high = 74 + (seed % 14);
  const draw = {
    end: <BookEnd height={high + 6} />, plant: <Plant height={high + 24} />, owl: <Owl height={high + 4} />, glass: <Hourglass height={high} />, mug: <Mug size={54} />,
  }[kind];
  const wide = { end: 26, plant: (high + 24) * 0.72, owl: (high + 4) * 0.68, glass: high * 0.58, mug: 54 }[kind];
  // Close enough to lean on; or, on a nearly empty shelf, a little way along.
  const at = left + x + (kind === 'end' ? 2 : Math.min(width - wide - 4, 8 + Math.max(0, width - wide - 20) * 0.3));
  return <View pointerEvents="none" style={{ position: 'absolute', left: at, top: 0, height: foot, justifyContent: 'flex-end' }}>{draw}</View>;
}

const OnShelf = memo(function OnShelf({ one, m, away, finished, nudge, nodes, onTake }: {
  one: Stood;
  m: Metrics;
  away: boolean;
} & Pick<BookcaseProps, 'finished' | 'nudge' | 'nodes' | 'onTake'>) {
  const { item, x, width, height, tilt } = one;
  const { id: about, out } = nudge;
  const own = item.id;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: about.value === own ? out.value * -20 : 0 }] }));
  const keep = useCallback(
    (node: ViewInstance | null) => {
      if (node) nodes.set(own, node);
      else nodes.delete(own);
    },
    [nodes, own],
  );
  const top = m.shelf.flag + m.shelf.tall - height - sink(one);
  const marks = score(item.score);
  const says = [
    item.title, item.subtitle && `by ${item.subtitle}`, finished(dayMonthYear(item.doneAt)), marks && `${marks} out of 10`, item.picture && 'has a picture',
  ];
  return (
    <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: m.shelf.x + x, top, width, height }, style]}>
      {marks && !away ? <Flag text={marks} width={width} tilt={tilt} seed={seedOf(own)} height={height} /> : null}
      <Pressable
        ref={keep}
        accessibilityRole="button"
        accessibilityLabel={says.filter(Boolean).join(', ')}
        accessibilityHint="Pulls it out to show its cover"
        onPress={(event) => onTake(own, event, tilt)}
        style={({ pressed }) => ({ width, height, opacity: away ? 0 : 1, transform: [{ rotate: `${tilt}deg` }, { translateY: pressed ? -5 : 0 }] })}>
        <Upright item={item} width={width} height={height} worn />
      </Pressable>
    </Animated.View>
  );
});

/** A slip of paper left in the top of the book, with its mark on it. */
function Flag({ text, width, height, tilt, seed }: { text: string; width: number; height: number; tilt: number; seed: number }) {
  const run = runOf(seed);
  const grown = useGrown();
  const [w, up] = [Math.round((text.length > 3 ? 34 : 27) * grown), (21 + run() * 4) * grown];
  const left = (width - w) * (0.25 + run() * 0.5);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, transform: [{ rotate: `${tilt}deg` }] }}>
      <View style={{ position: 'absolute', left, top: -up, width: w, height: up + 6, transform: [{ rotate: `${(run() - 0.5) * 7}deg` }] }}>
        <Svg width={w} height={up + 6}>
          <Path d={`M0.4 1.2L7 0.3 15 1L${w - 0.4} 0.2V${up + 6}H0.6Z`} fill="#F4EAD0" />
          <Path d={`M${w - 4} 0.4L${w - 0.4} 0.2V${up + 6}H${w - 4}Z`} fill="#C9B88E" opacity={0.6} />
          <Path d={`M0.6 ${up - 3}H${w}V${up + 6}H0.6Z`} fill="#4A3A20" opacity={0.3} />
        </Svg>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.mark}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { position: 'absolute', left: 0, top: 0 },
  mark: { position: 'absolute', left: -4, right: -4, top: 0, textAlign: 'center', fontFamily: font.caveat.bold, fontSize: 18, lineHeight: 21, color: C.print },
});
