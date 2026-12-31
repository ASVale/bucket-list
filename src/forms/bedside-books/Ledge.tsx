import { memo } from 'react';
import { Pressable, View } from 'react-native';

import type { ItemId, ItemView } from '@/core';

import { Cover } from './covers/Cover';
import type { Metrics } from './metrics';
import { Hand } from './room/Hand';
import { Plate } from './room/Table';
import { Wood } from './room/Wood';
import type { BedWords } from './wording';

const BOARD = 14;
const TALL = 1.56;

/**
 * On an iPad: picture ledges beside the bed, with the next few books facing the
 * room. As many rows as there is wall for.
 */
export const Ledge = memo(function Ledge({ m, items, words, outId, onTake }: {
  m: Metrics;
  /** From the top of the pile down. */
  items: readonly ItemView[];
  words: BedWords;
  outId: ItemId | null;
  onTake(id: ItemId): void;
}) {
  const { x, width } = m.ledge!;
  const top = m.tabs.y + m.tabs.height + 30;
  const room = m.height - Math.max(m.bottom, 16) - top;
  const small = Math.floor((width - 46) / 2);
  /** Under a board: the plate, or a word on the wall. */
  const under = Math.round(40 * m.grown);
  const smallRow = small * TALL + BOARD + under;
  const big = Math.min(width - 30, Math.floor((room * 0.62 - under) / TALL));
  const rows = Math.max(0, Math.floor((room - big * TALL - BOARD - under) / smallRow));
  const after = Array.from({ length: rows }, (_, at) => items.slice(1 + at * 2, 3 + at * 2)).filter((row) => row.length > 0);
  const used = big * TALL + BOARD + under + rows * smallRow;
  const start = top + Math.max(0, (room - used) / 2);
  const face = (item: ItemView, w: number, left: number, tilt: number) => (
    <Pressable
      key={item.id}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, on the ledge`}
      onPress={() => onTake(item.id)}
      style={({ pressed }) => ({ position: 'absolute', left, top: 0, width: w, height: w * TALL, opacity: item.id === outId ? 0.25 : 1, boxShadow: '7px 5px 14px rgba(0,0,0,0.55), 2px 1px 3px rgba(0,0,0,0.5)', transform: [{ translateY: pressed ? -4 : 0 }, { rotate: `${tilt}deg` }] })}>
      <Cover item={item} width={w} height={Math.round(w * TALL)} />
    </Pressable>
  );
  const board = (y: number, seed: number) => (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: y, width, height: BOARD, boxShadow: '4px 10px 14px rgba(0,0,0,0.5)' }}><Wood width={width} height={BOARD} seed={seed} /></View>
  );
  if (items.length === 0) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: x, top: 0, width, height: m.height }}>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: start, width, height: big * TALL + BOARD + under }}>
        {face(items[0], big, (width - big) / 2, 0)}
        {board(big * TALL, 201)}
        <Plate text={words.upNext} x={width / 2} y={big * TALL + BOARD + 5} />
      </View>
      {after.map((row, at) => (
        <View key={row[0].id} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: start + big * TALL + BOARD + under + at * smallRow, width, height: smallRow }}>
          {row.map((item, col) => face(item, small, 15 + col * (small + 16), col === 1 && at === 0 ? 0.8 : 0))}
          {board(small * TALL, 203 + at)}
          {at === 0 ? <Hand lines={words.then} x={width / 2 - 60} y={small * TALL + BOARD + 5} width={150} size={19} tilt={-2} /> : null}
        </View>
      ))}
    </View>
  );
});
