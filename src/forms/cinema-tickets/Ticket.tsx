import { StyleSheet, View } from 'react-native';

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth } from '../shared/dates';
import { wordsFor } from '../words';
import type { FoyerLayout } from './layout';
import { colour } from './palette';
import { bodySheet, shadowSheet } from './paper';
import { Paper, Print } from './PaperImage';
import { admits, fitTitle, fitTitleIn, serialFor, smallPrint, tearFor } from './print';
import { StubFront } from './Stub';

/** Words printed on the main part of a ticket. */
export interface TicketCopy {
  /** Top line, small: "Admit two · No. 032". */
  head: string;
  title: string;
  /** Bottom line, small. Omitted when there is nothing true to print. */
  foot?: string;
}

const PRINT_LEFT = 24;
const PRINT_RIGHT = 16;
const large = ({ ticket }: FoyerLayout) => ticket.h > 170;
const printSize = (layout: FoyerLayout) => (large(layout) ? 13 : layout.ticket.h < 130 ? 9.5 : 11) * layout.text;

/** JetBrains Mono is 0.6 em wide, so the small print can be counted. */
function lettersAcross(layout: FoyerLayout): number {
  const { w, stubW } = layout.ticket;
  return Math.floor((w - stubW - PRINT_LEFT - PRINT_RIGHT) / (printSize(layout) * 0.6));
}

export function copyFor(item: ItemView, collection: Collection, layout: FoyerLayout): TicketCopy {
  const seen = item.status === 'done';
  const when = dayMonth(item.doneAt);
  const { home, Done } = wordsFor(collection, 'cinema-tickets');
  const again = `${home ? 'Seen' : Done}${when ? ` ${when}` : ' before'}`;
  const whole = `${again} · ${home ? 'watch again?' : 'once more?'}`;
  return {
    head: `${admits(collection)} · ${serialFor(item, collection)}`,
    title: item.title,
    foot: seen ? (layout.text > 1 && whole.length > lettersAcross(layout) ? again : whole) : smallPrint(item, lettersAcross(layout), home),
  };
}

/** The cream part, without its stub. */
export function TicketBody({
  copy,
  layout,
  variant,
}: {
  copy: TicketCopy;
  layout: FoyerLayout;
  variant: number;
}) {
  const { w, h, stubW } = layout.ticket;
  const bodyW = w - stubW;
  const small = h < 130;
  const big = large(layout);
  const { text } = layout;
  const lines = small ? 2 : 3;
  const most = small ? 34 : big ? h * 0.3 : 46;
  const usual = big ? styles.larger : small ? styles.smaller : styles.small;
  const pad = text > 1 ? 13 : small ? 15 : 19;
  const size =
    text > 1
      ? fitTitleIn(copy.title, { width: bodyW - 46, height: h - pad * 2 - usual.lineHeight * text * 2 - 4, lines, leading: 0.96 }, most * text, 17)
      : fitTitle(copy.title, bodyW - 46, lines, most, 17);
  // As much larger as the line is wide enough for.
  const print = (words: string) => {
    const by = Math.max(1, Math.min(text, (bodyW - PRINT_LEFT - PRINT_RIGHT) / (words.length * 0.6 * usual.fontSize)));
    return [styles.print, { fontSize: usual.fontSize * by, lineHeight: usual.lineHeight * by }];
  };
  return (
    <View style={{ width: bodyW, height: h }}>
      <Paper sheet={bodySheet(bodyW, h, variant)} />
      <View style={[styles.words, { paddingVertical: pad }]}>
        <Print numberOfLines={1} style={print(copy.head)}>
          {copy.head}
        </Print>
        <Print
          numberOfLines={lines}
          style={[styles.title, { fontSize: size, lineHeight: size * 0.96 }]}>
          {copy.title}
        </Print>
        <Print numberOfLines={1} style={print(copy.foot ?? '')}>
          {copy.foot ?? ''}
        </Print>
      </View>
    </View>
  );
}

/** Turns a stub, which is drawn lying down, to stand at the end of a ticket. */
export function Upright({ layout, children }: { layout: FoyerLayout; children: React.ReactNode }) {
  const { h, stubW } = layout.ticket;
  return (
    <View
      style={{
        position: 'absolute',
        left: (stubW - h) / 2,
        top: (h - stubW) / 2,
        width: h,
        height: stubW,
        transform: [{ rotate: '90deg' }],
      }}>
      {children}
    </View>
  );
}

export function BodyShadow({ layout }: { layout: FoyerLayout }) {
  const { w, h, stubW } = layout.ticket;
  return <Paper sheet={shadowSheet('body', w - stubW, h)} x={3} y={7} />;
}

/** A whole ticket with nothing to touch: what the machine riffles through. */
export function PlainTicket({
  item,
  collection,
  layout,
}: {
  item: ItemView;
  collection: Collection;
  layout: FoyerLayout;
}) {
  const { w, h, stubW } = layout.ticket;
  return (
    <View style={{ width: w, height: h }}>
      <View style={{ position: 'absolute', left: w - stubW, width: stubW, height: h }}>
        <Upright layout={layout}>
          <StubFront item={item} collection={collection} layout={layout} />
        </Upright>
      </View>
      <TicketBody copy={copyFor(item, collection, layout)} layout={layout} variant={tearFor(item)} />
    </View>
  );
}

const styles = StyleSheet.create({
  words: {
    flex: 1,
    justifyContent: 'space-between',
    paddingLeft: PRINT_LEFT,
    paddingRight: PRINT_RIGHT,
  },
  print: { color: colour.print, fontFamily: font.mono.medium },
  small: { fontSize: 11, lineHeight: 14 },
  smaller: { fontSize: 9.5, lineHeight: 12 },
  larger: { fontSize: 13, lineHeight: 17 },
  title: { color: colour.ink, fontFamily: font.barlow.bold, textTransform: 'uppercase' },
});
