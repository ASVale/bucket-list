import { grown, PAINTED } from '@/ui/a11y/textScale';

/** A line of the slip, before the scale: with larger words a title more often takes two lines. */
const line = (text: number) => (text > 1 ? 41 : 36);

export interface SlipMetrics {
  width: number;
  height: number;
  /** Points per point of the design page's 284-wide phone. */
  s: number;
  /** How much bigger the words are than usual (the phone's text size). */
  text: number;
  header: { top: number; height: number; title: number };
  slip: { left: number; top: number; width: number; height: number };
  /** The printed sentence at the head of the slip; 0 where there is no room. */
  preamble: number;
  columnHead: number;
  /** From the top of the slip to the first row. */
  listTop: number;
  /** Rows on view between the column heads and the lip of the pocket. */
  listHeight: number;
  /** How much of the list runs on behind the pocket. */
  tuck: number;
  /** Room each side of the slip that a paper clip may use. */
  bleed: number;
  rowHeight: number;
  columns: { title: number; returned: number; mark: number };
  /** Size of a stamped date. */
  stampSize: number;
  stamper: { width: number; height: number };
  /** `s` is the pocket's own scale: it is smaller where it has only part of the page. */
  pocket: { left: number; width: number; top: number; height: number; inset: number; notch: number; s: number };
  /** An iPad: where the last few cards to come back are kept, and how deep one is. */
  returned: { left: number; top: number; width: number; height: number; card: number } | null;
  card: { width: number; height: number; rise: number };
  /** Rows of history kept in sight above the book on loan. */
  lead: number;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** From this width there is a page beside the slip. The slip stays the size of a slip. */
const REGULAR = 600;

/**
 * An iPad. Lying down, the slip runs the height of the page with the pocket and
 * the returned cards beside it; standing up, it is tucked in the pocket as ever,
 * with the cards down its side.
 */
function wideMetrics(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  fontScale: number,
): SlipMetrics {
  const s = 1.3;
  const low = height < 1000;
  const text = grown(fontScale, PAINTED);
  const title = 44;
  const header = { top: insets.top + 8, height: title + Math.round(34 + 13.5 * s * (text - 1)), title };
  const top = header.top + header.height;

  const left = 20;
  const side = low ? 284 : 178;
  const sideLeft = width - side - 18;
  const slipWidth = sideLeft - left - 26;
  const mark = Math.round(slipWidth * 0.15);
  const returned = Math.round(slipWidth * 0.295);
  const columns = { title: slipWidth - returned - mark, returned, mark };

  const foot = Math.max(insets.bottom, 12);
  const pocketS = low ? 1.12 : s;
  const pocketHeight = Math.round((152 + 31 * (text - 1)) * pocketS + foot);
  const pocket = {
    left: low ? sideLeft - 8 : 0,
    width: low ? side + 16 : width,
    top: height - pocketHeight,
    height: pocketHeight,
    inset: low ? 8 : 12,
    notch: Math.round(26 * pocketS),
    s: pocketS,
  };

  const preamble = Math.round(28 * s * text);
  const columnHead = Math.round(19 * s * text);
  const listTop = preamble + columnHead;
  const rowHeight = Math.round(line(text) * s * text);
  const listHeight = (low ? height - 26 : pocket.top) - top - listTop;
  const stamperWidth = Math.round(returned * 1.04);
  const rise = Math.round(178 * pocketS * text);
  return {
    width,
    height,
    s,
    text,
    header,
    slip: { left, top, width: slipWidth, height: listTop + listHeight + (low ? 0 : Math.round(40 * s)) },
    preamble,
    columnHead,
    listTop,
    listHeight,
    tuck: low ? 0 : pocket.notch,
    bleed: 17,
    rowHeight,
    columns,
    stampSize: (returned - 13) / (9 * 0.6),
    stamper: { width: stamperWidth, height: Math.round((stamperWidth * 92) / 66) },
    pocket,
    returned: { left: sideLeft, top: top + 4, width: side, height: pocket.top - top - 26, card: 102 },
    card: { width: low ? side - 16 : 360, height: rise + Math.round(44 * pocketS), rise },
    lead: 4,
  };
}

/** Everything the page is laid out from: the room there is, and the text size. */
export function slipMetrics(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  fontScale = 1,
): SlipMetrics {
  if (width >= REGULAR) return wideMetrics(width, height, insets, fontScale);
  const s = clamp(Math.min(width / 284, height / 560), 1, 1.5);
  const short = height < 660;
  const text = grown(fontScale, PAINTED);

  const title = Math.round(33 * s);
  // Larger, the two lots of words under the name go one above the other.
  const under = text > 1 ? Math.round((13.5 * text + 13 * text - 13.5) * s) : 0;
  const header = { top: insets.top + (short ? 4 : 10), height: title + Math.round(short ? 22 : 28) + under, title };

  const left = Math.round(13 * s);
  const slipWidth = width - left * 2;
  const mark = Math.round(slipWidth * 0.15);
  const returned = Math.round(slipWidth * 0.295);
  const columns = { title: slipWidth - returned - mark, returned, mark };

  const foot = Math.max(insets.bottom, 12);
  const pocketHeight = Math.round(((short ? 143 : 150) + 31 * (text - 1)) * s + foot);
  const pocket = {
    left: 0,
    width,
    s,
    top: height - pocketHeight,
    height: pocketHeight,
    inset: Math.round(8 * s),
    notch: Math.round(26 * s),
  };

  const top = header.top + header.height;
  const preamble = short ? 0 : Math.round(28 * s * text);
  const columnHead = Math.round(19 * s * text);
  const listTop = preamble + columnHead;
  const rowHeight = Math.round(line(text) * s * text);
  const listHeight = Math.max(rowHeight * 2, pocket.top - top - listTop);
  const stamperWidth = Math.round(returned * 1.04);
  const cardWidth = Math.round(Math.min(width * 0.78, 360));
  const rise = Math.round(Math.min(listHeight + listTop - 6, 164 * s * text));

  return {
    width,
    height,
    s,
    text,
    header,
    // It leans to the left from its foot, so it is pasted a little to the right.
    slip: { left: left + Math.round(3 * s), top, width: slipWidth, height: listTop + listHeight + Math.round(40 * s) },
    preamble,
    columnHead,
    listTop,
    listHeight,
    tuck: pocket.notch,
    bleed: left,
    rowHeight,
    columns,
    stampSize: (returned - 13) / (9 * 0.6),
    stamper: { width: stamperWidth, height: Math.round((stamperWidth * 92) / 66) },
    pocket,
    returned: null,
    card: { width: cardWidth, height: rise + Math.round(44 * s), rise },
    lead: clamp(Math.floor((listHeight / rowHeight) * 0.42), 1, 4),
  };
}
