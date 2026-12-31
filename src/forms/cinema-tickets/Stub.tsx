import { StyleSheet, View } from 'react-native';

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, score } from '../shared/dates';
import type { FoyerLayout } from './layout';
import { colour } from './palette';
import { stubSheet } from './paper';
import { Paper, Print } from './PaperImage';
import { fitTitle, fitTitleIn, serialFor, stockFor, tearFor } from './print';

export interface StubProps {
  item: ItemView;
  collection: Collection;
  layout: FoyerLayout;
}

/** Paper of an item's stub, lying on its side: `ticket.h` wide, `stubW` tall. */
export function StubPaper({ item, layout }: Pick<StubProps, 'item' | 'layout'>) {
  const { h, stubW } = layout.ticket;
  return <Paper sheet={stubSheet(h, stubW, stockFor(item), tearFor(item))} />;
}

/** The side you see while it is still on the ticket. */
export function StubFront({ item, collection, layout }: StubProps) {
  const { h, stubW } = layout.ticket;
  const { text } = layout;
  const size = fitTitle(`Tear when ${collection.wording.done}`, text > 1 ? h - 18 : h - 30, 1, (h > 170 ? h * 0.12 : 19) * text, 10);
  return (
    <View style={{ width: h, height: stubW }}>
      <StubPaper item={item} layout={layout} />
      <View style={styles.front}>
        <Print numberOfLines={1} style={[styles.tear, text > 1 && styles.tearClose, { fontSize: size, lineHeight: size * 1.15 }]}>
          Tear when {collection.wording.done}
        </Print>
        <Print style={[styles.serial, text > 1 && { fontSize: 10 * text }]}>{serialFor(item, collection)}</Print>
      </View>
    </View>
  );
}

/** The side that lands face up in the pile: what it was, when, and the score. */
export function StubBack({
  item,
  collection,
  layout,
  date,
}: StubProps & {
  /** Overrides the item's own date: the stub in flight is not dated yet. */
  date?: string;
}) {
  const { h, stubW } = layout.ticket;
  // An iPad's stubs are printed large, because the pile shows them scaled down.
  const large = stubW > 95;
  const big = large ? stubW * 0.25 : stubW > 74 ? 23 : 19;
  const one = fitTitle(item.title, h - 28, 1, big, 6);
  // Two lines have to leave room for the date beneath them.
  const twoLines = Math.floor((stubW - 22 - (large ? 24 : stubW > 74 ? 17 : 14)) / 2);
  const usual = one >= big * 0.6 ? one : fitTitle(item.title, h - 26, 2, Math.min(big, twoLines), 10);
  const { words } = layout.pile;
  const dateSize = large ? { fontSize: stubW * 0.14, lineHeight: stubW * 0.17 } : stubW > 74 ? styles.dateUsual : styles.dateSmall;
  const scoreSize = large ? { fontSize: stubW * 0.17, lineHeight: stubW * 0.2 } : stubW > 74 ? styles.scoreUsual : styles.scoreSmall;
  const grownBy = ({ fontSize, lineHeight }: { fontSize: number; lineHeight: number }) => ({ fontSize: fontSize * words, lineHeight: lineHeight * words });
  const size =
    words > 1
      ? fitTitleIn(item.title, { width: h - 28, height: stubW - 18 - scoreSize.lineHeight * words, lines: 2, leading: 1 }, big * words, 10)
      : usual;
  const when = dayMonth(date ?? item.doneAt) || collection.wording.done;
  const rated = date === undefined ? score(item.score) : '';
  return (
    <View style={{ width: h, height: stubW }}>
      <StubPaper item={item} layout={layout} />
      <View style={[styles.back, words > 1 && styles.backFull]}>
        <Print numberOfLines={2} style={[styles.title, { fontSize: size, lineHeight: size }]}>
          {item.title}
        </Print>
        <View style={styles.foot}>
          <Print numberOfLines={1} style={[styles.date, grownBy(dateSize)]}>
            {when}
          </Print>
          {rated ? (
            <Print style={[styles.score, grownBy(scoreSize)]}>{rated}</Print>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  front: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 4 },
  tear: {
    color: colour.ink,
    fontFamily: font.barlow.bold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  // Set closer, for larger letters in the same height.
  tearClose: { letterSpacing: 0.2 },
  serial: { color: colour.ink, fontFamily: font.mono.regular, fontSize: 10, marginTop: 2 },
  back: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 12,
  },
  backFull: { paddingTop: 8, paddingBottom: 9 },
  title: { color: colour.ink, fontFamily: font.barlow.bold, textTransform: 'uppercase' },
  foot: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  date: { color: colour.ink, fontFamily: font.mono.medium },
  dateUsual: { fontSize: 12.5, lineHeight: 15 },
  dateSmall: { fontSize: 11, lineHeight: 13 },
  score: { color: colour.ink, fontFamily: font.mono.bold },
  scoreUsual: { fontSize: 16, lineHeight: 18 },
  scoreSmall: { fontSize: 13, lineHeight: 15 },
});
