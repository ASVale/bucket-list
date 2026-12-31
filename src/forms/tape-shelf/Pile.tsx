import { memo, useCallback, useImperativeHandle, useMemo, useRef, type ReactNode, type Ref } from 'react';
import { FlatList, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import type { ItemId, ItemView } from '@/core';

import { useGrown } from '../engines/useGrown';
import { SheetImage } from '../shared/SheetImage';
import { useCabinet } from './cabinet';
import { readyFace } from './Cassette';
import { boardSheet } from './draw/furniture';
import { Dymo, dymoGrown } from './Dymo';
import { lookOf } from './look';
import { ROW, type Metrics } from './metrics';
import { Moving, type Move } from './Moving';
import { C } from './palette';
import type { PileRow } from './rows';
import { SleevedSpine, TapeSpine } from './Spine';
import { said } from './wording';

/** A board across the pile, with what is under it written on the edge. */
const BOARD = 52;
const TOP = 10;

/** `tall` is how tall a tape is. */
const heightOf = (row: PileRow, tall: number) => (row.kind === 'board' ? Math.round((BOARD * tall) / ROW) : tall);

/** How far down each row begins. */
function topsOf(rows: readonly PileRow[], tall: number): number[] {
  const tops: number[] = [];
  let y = TOP;
  for (const row of rows) {
    tops.push(y);
    y += heightOf(row, tall);
  }
  return tops;
}

export interface PileHandle {
  /** Bring one into view. Gives which row it is, and the first and last of those then showing; null if it is not in the pile. */
  show(id: ItemId, still: boolean): { row: number; first: number; last: number } | null;
}

/** The hand that goes down the pile: which row it is at, and how hard it has hold. */
export interface HandAt {
  at: SharedValue<number>;
  grip: SharedValue<number>;
}

export function Pile({ m, rows, sleeved, move, out, hand, onPull, onGone, held, ref }: {
  m: Metrics;
  rows: PileRow[];
  sleeved: boolean;
  move: Move | null;
  /** The one that is pulled out. */
  out: ItemId | null;
  /** None until the lucky dip is first pressed: a row that can be moved costs far more to put up than one that cannot. */
  hand: HandAt | null;
  onPull(item: ItemView, from: unknown, tilt: number): void;
  onGone(): void;
  held(id: ItemId, node: ViewInstance | null): void;
  ref?: Ref<PileHandle>;
}) {
  const list = useRef<FlatList<PileRow>>(null);
  const offset = useRef(0);
  const { row: tall, pile: { h } } = m;
  const tops = useMemo(() => topsOf(rows, tall), [rows, tall]);
  const all = rows.length === 0 ? TOP : tops[tops.length - 1] + heightOf(rows[rows.length - 1], tall);

  useImperativeHandle(ref, () => ({
    show(id, still) {
      const row = rows.findIndex((one) => one.kind === 'tapes' && one.items.some((item) => item.id === id));
      if (row < 0) return null;
      const most = Math.max(0, all - h);
      const y = tops[row];
      let to = Math.min(most, offset.current);
      if (y < to + tall || y > to + h - tall * 2) {
        to = Math.min(most, Math.max(0, y - h * 0.45));
        // A long way is not worth watching.
        list.current?.scrollToOffset({ offset: to, animated: !still && Math.abs(to - offset.current) < 1600 });
      }
      const first = Math.max(0, tops.findIndex((top) => top >= to));
      return { row, first, last: Math.min(rows.length - 1, first + Math.floor(h / tall) - 1) };
    },
  }), [rows, tops, all, h, tall]);

  const draw = useCallback(
    ({ item: row, index }: { item: PileRow; index: number }) =>
      row.kind === 'board' ? (
        <Between text={row.text} width={m.pile.w} />
      ) : (
        <Tapes row={row} index={index} m={m} sleeved={sleeved} move={move} out={out} hand={hand} onPull={onPull} onGone={onGone} held={held} />
      ),
    [m, sleeved, move, out, hand, onPull, onGone, held],
  );

  return (
    <FlatList
      ref={list}
      data={rows}
      renderItem={draw}
      keyExtractor={(row) => row.key}
      extraData={draw}
      getItemLayout={(_, index) => ({ index, offset: tops[index] ?? 0, length: rows[index] ? heightOf(rows[index], tall) : tall })}
      onScroll={({ nativeEvent }) => {
        offset.current = nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={32}
      // The first few with the cabinet, the rest a moment after, so that the list opens at once.
      initialNumToRender={6}
      maxToRenderPerBatch={8}
      windowSize={3}
      // A pile stands on something: a short one is at the foot of the shelf, not hanging from the top of it.
      contentContainerStyle={styles.standing}
      style={{ position: 'absolute', left: m.pile.x, top: m.pile.y, width: m.pile.w, height: h }}
    />
  );
}

function Between({ text, width }: { text: string; width: number }) {
  const grown = useGrown();
  return (
    <View style={{ width, height: Math.round(BOARD * grown), justifyContent: 'center' }}>
      <View style={styles.board}><SheetImage sheet={boardSheet(width, Math.round(32 * grown), 'between')} /></View>
      <View accessible accessibilityRole="header" accessibilityLabel={text.toLowerCase()} style={styles.between}>
        <Dymo text={text} colour={C.dymoBrown} size={dymoGrown(text, 10, width - 40, 1, grown)} room={width - 40} tilt={0.5} />
      </View>
    </View>
  );
}

const Tapes = memo(function Tapes({ row, index, m, sleeved, move, out, hand, onPull, onGone, held }: {
  row: Extract<PileRow, { kind: 'tapes' }>;
  index: number;
  m: Metrics;
  sleeved: boolean;
  move: Move | null;
  out: ItemId | null;
  /** None until the lucky dip is first pressed: a row that can be moved costs far more to put up than one that cannot. */
  hand: HandAt | null;
  onPull(item: ItemView, from: unknown, tilt: number): void;
  onGone(): void;
  held(id: ItemId, node: ViewInstance | null): void;
}) {
  const cabinet = useCabinet();
  const { words, reduced } = cabinet;
  const each = m.pile.w / m.columns;
  // Put up with the list, but out of sight until it is scrolled: what is on show is painted first.
  const later = index * m.row > m.pile.h && index * m.row < m.pile.h * 2;
  const spare = Math.max(2, (each - m.tape) / 2 - 9);
  const tapes = (
    <>
      {row.items.map((item) => {
        const look = lookOf(item, words.shared);
        const left = (each - m.tape) / 2 + look.dx * Math.min(spare, 20);
        const style = { marginLeft: left, marginRight: each - m.tape - left, width: m.tape, transform: [{ rotate: `${look.tilt}deg` }] };
        if (move?.id === item.id) {
          return <View key={item.id} style={style}><Moving item={item} width={m.tape} way={move.way} snapped={move.snapped} onGone={onGone} /></View>;
        }
        return (
          <Pressable
            key={item.id}
            ref={(node) => held(item.id, node)}
            accessibilityRole="button"
            accessibilityLabel={`${said(item, words)}. Pull it out`}
            onPressIn={() => readyFace(item, m.front.width, cabinet, row.quiet)}
            onPress={(event) => onPull(item, event, look.tilt)}
            style={[style, { height: m.row, opacity: out === item.id ? 0 : 1 }]}>
            {sleeved ? <SleevedSpine item={item} width={m.tape} later={later} /> : <TapeSpine item={item} width={m.tape} quiet={row.quiet} later={later} />}
          </Pressable>
        );
      })}
    </>
  );
  return hand && !reduced ? <Riffled index={index} hand={hand}>{tapes}</Riffled> : <View style={styles.row}>{tapes}</View>;
});

/** Drawn out a little as the hand goes over it. */
function Riffled({ index, hand, children }: { index: number; hand: HandAt; children: ReactNode }) {
  const drawnOut = useAnimatedStyle(() => {
    const away = index - hand.at.value;
    return { transform: [{ translateX: -30 * hand.grip.value * Math.exp(-away * away * 0.9) }] };
  });
  return <Animated.View style={[styles.row, drawnOut]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  standing: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: TOP },
  row: { flexDirection: 'row' },
  board: { position: 'absolute', left: 0, top: 9 },
  between: { alignSelf: 'flex-start', marginLeft: 16, marginTop: -1 },
});
