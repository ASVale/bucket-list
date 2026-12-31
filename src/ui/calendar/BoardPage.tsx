import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bestOf, thingsIn, type Happening } from '@/core/calendar';
import { font } from '@/theme/fonts';

import { count } from '../rewards/words';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { signHeight, Sign } from '../wrapped/entry/Sign';
import { Drawing } from './art/Drawing';
import type { WallLayout } from './layout';
import { PAGE } from './look';
import type { PageActions } from './MonthPage';
import { TitleRow } from './TitleRow';
import { plainDate, things } from './words';

export interface YearBoard {
  year: number;
  /** False where going back to it needs membership. */
  open: boolean;
  /** It has a year book to open. */
  book: boolean;
}

/** From the top of the board to its row with the arrows: the sign hangs over it. */
export function boardTop({ page, wide, k }: Pick<WallLayout, 'page' | 'wide' | 'k'>): { sign: number; row: number } {
  const sign = Math.min(wide ? 280 : page.h < 520 ? (k > 1.1 ? 104 : 176) : 262, page.w - 70);
  // All of it together, a little above the middle.
  return { sign, row: 14 + Math.round(Math.max(0, (page.h - 560) * 0.4)) + signHeight(sign, 'titled') };
}

/** The back of a year, turned to after its December: where its Wrapped is kept. */
export const BoardPage = memo(function BoardPage({ board, all, layout, before, after, actions, onWrapped, onBook }: {
  board: YearBoard;
  /** Everything, whatever the filter. */
  all: readonly Happening[];
  layout: WallLayout;
  before: boolean;
  after: boolean;
  actions: PageActions;
  onWrapped: (board: YearBoard) => void;
  onBook: (year: number) => void;
}) {
  const { year, open, book } = board;
  const { page, wide } = layout;
  const theirs = useMemo(() => all.filter(({ on, nth }) => nth === 1 && on?.startsWith(`${year}-`)), [all, year]);
  const lists = new Set(theirs.map(({ collection }) => collection.id)).size;
  const { sign, row } = boardTop(layout);
  const tight = page.h < 520;
  const size = wide ? 84 : tight ? 48 : 72;
  const best = useMemo(() => bestOf(theirs, wide ? 6 : 4), [theirs, wide]);
  const line = `${things(thingsIn(theirs))} on ${count(lists, 'list')}. ${open ? 'Its Wrapped is kept here, behind December.' : 'Every day of it is still here. Its Wrapped comes with membership.'}`;
  return (
    <View style={[styles.board, { width: page.w, height: page.h }]}>
      <View aria-hidden style={[styles.sign, { height: row - 12 }]}><Sign year={year} width={sign} kind="titled" on="paper" /></View>
      <TitleRow name={`That was ${year}`} layout={{ ...layout, k: Math.min(layout.k, 1.1) }} before={before} after={after} opens={false} />
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={tight ? 1.2 : 1.5} style={styles.line}>{line}</Text>
        {open
          ? <InkButton label={`Open ${year}’s Wrapped`} onPress={() => onWrapped(board)} />
          : <PencilButton label="About earlier years" accessibilityLabel={`About earlier years. ${year}’s Wrapped comes with membership`} onPress={() => onWrapped(board)} />}
        {book ? <TextButton label="Open the year book" accessibilityLabel={`Open the year book for ${year}`} onPress={() => onBook(year)} style={styles.book} /> : null}
      </View>
      {tight && layout.k > 1.1 ? null : <View style={styles.shelf}>
        {best.map((one, index) => (
          <Pressable
            key={one.key}
            accessibilityRole="button"
            accessibilityLabel={`${one.item.title}, ${plainDate(one.on!)}`}
            onPress={(event) => actions.thing(one, { x: page.w / 2 + (index - best.length / 2) * (size + 6), y: row + 210, w: size, h: size }, event)}
            style={({ pressed }) => ({ transform: [{ translateY: pressed ? -3 : 0 }] })}>
            <Drawing collection={one.collection} item={one.item} size={size} />
          </Pressable>
        ))}
      </View>}
    </View>
  );
});

const styles = StyleSheet.create({
  board: { backgroundColor: PAGE.board, alignItems: 'stretch', overflow: 'hidden', borderBottomWidth: 1, borderBottomColor: '#A98F5B' },
  sign: { alignItems: 'center', justifyContent: 'flex-end', marginTop: 12 },
  words: { flexShrink: 1, alignItems: 'center', paddingHorizontal: 22, paddingTop: 4 },
  line: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: '#2A2114', textAlign: 'center', maxWidth: 320, marginBottom: 14 },
  book: { alignSelf: 'center' },
  shelf: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 6, alignSelf: 'center', marginTop: 24, paddingHorizontal: 12, paddingBottom: 2,
    borderBottomWidth: 7, borderBottomColor: '#A98F5B', boxShadow: '0px 5px 5px -3px rgba(60,40,10,0.4)',
  },
});
