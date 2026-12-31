import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { hasRecipe, type ItemView } from '@/core';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { bareplate, servedPlate } from './draw/plates';
import { markSheet, rackSheet } from './draw/room';
import { Laid, type Wait } from './Laid';
import type { HobLayout } from './layout';
import { foodOf, glazeOf } from './look';
import { C } from './palette';
import { Tape } from './Tape';
import type { Words } from './wording';
import { Letter } from './Words';

/** One shelf of the rack: a plate for each dish, with the day and the mark written on the front of the shelf. */
export const PlateRow = memo(function PlateRow({ items, first, layout, words, wait, onOpen }: {
  items: ItemView[];
  first: boolean;
  layout: HobLayout;
  words: Words;
  /** For the painting, if it is below what can be seen. */
  wait: Wait;
  onOpen(itemId: string): void;
}) {
  const { list, rack, side, grow } = layout;
  // The rack goes from wall to wall on a phone.
  const out = layout.wide ? 0 : side;
  const each = list.w / rack.columns;
  return (
    <View style={{ width: list.w, height: rack.row }}>
      <View style={{ position: 'absolute', left: -out, top: 0 }}>
        <Laid sheet={rackSheet(list.w + out * 2, rack.row, rack.board, rack.columns, first)} wait={wait} />
      </View>
      {items.length === 0 ? (
        <View style={{ height: rack.board, alignItems: 'center', justifyContent: 'center' }}>
          <Tape w={Math.min(290 * grow, list.w - 20)} h={Math.round((grow > 1 && list.w < 330 ? 92 : 78) * grow)} tilt={-1.6}>
            <Letter as="pen" size={21 * grow} colour={C.tapeInk} align="center">{words.bareRack}</Letter>
            <Letter as="pen" size={14.5 * grow} colour={C.tapeInk} align="center" style={{ paddingHorizontal: 12 }}>{words.bareRackWhy}</Letter>
          </Tape>
        </View>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          {items.map((item) => <Plate key={item.id} item={item} width={each} layout={layout} words={words} wait={wait} onOpen={onOpen} />)}
        </View>
      )}
    </View>
  );
});

const Plate = memo(function Plate({ item, width, layout, words, wait, onOpen }: { item: ItemView; width: number; layout: HobLayout; words: Words; wait: Wait; onOpen(itemId: string): void }) {
  const { rack, grow } = layout;
  const art = useArtwork(item);
  const loved = item.sentiment === 'loved';
  const glaze = glazeOf(item.id);
  const size = rack.plate;
  const mark = score(item.score);
  const disc = Math.round(32 * grow);
  const times = 1 + (item.visits?.length ?? 0);
  const last = item.visits?.at(-1)?.at ?? item.doneAt;
  const when = dayMonthYear(last);
  // Each leans its own way in the groove.
  const lean = ((item.id.length * 7) % 9) - 4;
  const well = Math.round(size * 0.6);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.title, `${words.done} ${when}`.trim(), times > 1 && `${times} times`, mark ? `scored ${mark}` : 'not scored', item.picture && 'has a picture', hasRecipe(item) && 'has a recipe'].filter(Boolean).join(', ')}
      onPress={() => {
        haptic.tap();
        onOpen(item.id);
      }}
      style={({ pressed }) => ({ width, height: rack.row, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
      <View style={{ position: 'absolute', top: rack.board - size - 2, width: size, height: size, transform: [{ rotate: `${lean}deg` }] }}>
        <Laid sheet={art ? bareplate(item.id, glaze, loved, size) : servedPlate(item.id, item.title, foodOf(item.title), glaze, loved, size)} wait={wait} />
        {art && art !== 'waiting' ? (
          <View style={{ position: 'absolute', left: (size - well) / 2, top: (size - well) / 2, width: well, height: well, borderRadius: well / 2, overflow: 'hidden' }}>
            <Art art={art} width={well} height={well} />
          </View>
        ) : null}
      </View>
      {mark ? (
        <View style={{ position: 'absolute', top: rack.board + 5 - disc, left: width / 2 + size / 2 + 7 - disc, width: disc, height: disc, justifyContent: 'center' }}>
          <Laid sheet={markSheet(disc, loved)} wait={wait} />
          <Letter as="figure" size={14 * grow} colour="#FFFFFF" align="center" track={-1}>{mark}</Letter>
        </View>
      ) : null}
      <View style={{ position: 'absolute', top: rack.board + 6, left: 5, right: 5, height: rack.row - rack.board - 15 }}>
        <Letter as="name" size={(width < 120 ? 13.5 : 15) * grow} leading={1.16} colour={C.boardInk} align="center" numberOfLines={2}>{item.title}</Letter>
        <Letter as="small" size={13 * grow} colour={C.boardSoft} align="center" track={1} numberOfLines={1} style={{ marginTop: 1 }}>
          {times > 1 ? `${times} times, last ${when}` : when}
        </Letter>
      </View>
    </Pressable>
  );
});
