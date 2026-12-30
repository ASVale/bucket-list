import type { EdgeInsets } from 'react-native-safe-area-context';

/**
 * Every position on the screen, worked out in one place from its size. The
 * torn stub flies from the ticket to the pile, so both ends must be known
 * numbers rather than whatever flexbox decides.
 */
export interface FoyerLayout {
  width: number;
  height: number;
  /** Left edge and width of the content column (centred on wide screens). */
  left: number;
  column: number;
  marquee: { y: number; h: number };
  tonight: { labelY: number; slotY: number };
  ticket: { x: number; y: number; w: number; h: number; stubW: number };
  /**
   * The roll of tickets waiting. `down`: it hangs beside tonight's ticket and is
   * pulled downwards, out of a slot of its own (a wide, low screen).
   */
  strip: { labelY: number; x: number; y: number; h: number; itemW: number; down: boolean };
  pile: { labelY: number; y: number; h: number; scale: number; columns: number; capacity: number };
  /** `beside`: the small choices stand next to the keys, not above them. */
  dock: { y: number; h: number; buttonH: number; rowH: number; beside: boolean };
  labelH: number;
  /** Where the curtain ends and the carpet begins. */
  hemY: number;
  /** Furnished for an iPad. */
  roomy: boolean;
}

export interface Slot {
  /** Centre of the stub on the screen. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}

const lerp = (from: number, to: number, along: number) => from + (to - from) * along;

const MAX_STUBS = 8;

/** From this width the foyer is furnished for an iPad, and no wider than the second. */
const REGULAR = 600;
const WIDEST = 760;
/** Lower than this, the queue hangs beside tonight's ticket instead of under it. */
const LOW = 1000;
/** Between two tickets of a roll that hangs down. */
export const DOWN_GAP = 10;

/**
 * An iPad's foyer. Lying down: a large ticket for tonight with the queue hanging
 * beside it, four stubs across the carpet. Upright: the ticket the full width of
 * the curtain, the queue under it, and a carpet deep enough for four rows.
 */
function layoutWide(
  width: number, height: number, insets: EdgeInsets, { left, width: column }: { left: number; width: number },
): FoyerLayout {
  const low = height < LOW;
  const top = insets.top + (insets.top > 24 ? 4 : 8);
  const bottom = Math.max(insets.bottom, 12);
  const margin = 26;
  const inner = column - margin * 2;
  const [labelH, gap] = [26, 16];

  const marquee = { y: top, h: low ? 92 : 112 };
  const labelY = marquee.y + marquee.h + gap;
  const slotY = labelY + labelH + 2;
  const w = low ? Math.round(inner * 0.64) : inner;
  const h = Math.round(Math.min(w * 0.44, 280, low ? height * 0.26 : height));
  const ticket = { x: left + margin, y: slotY + 12, w, h, stubW: Math.round(h * 0.55) };

  const between = 30;
  const strip = low
    ? { labelY, x: ticket.x + w + between, y: slotY + 12, h: 62, itemW: inner - w - between, down: true }
    : { labelY: ticket.y + h + gap + 4, x: ticket.x, y: ticket.y + h + gap + labelH + 9, h: 92, itemW: Math.round(inner / 3.15), down: false };

  const buttonH = 60;
  const rowH = low ? buttonH : 44;
  const dockH = low ? buttonH : buttonH + rowH + 4;
  const dock = { y: height - bottom - dockH, h: dockH, buttonH, rowH, beside: low };

  const hemY = low ? ticket.y + h + 24 : strip.y + strip.h + gap + 6;
  const pileLabelY = hemY + 12;
  const pileY = pileLabelY + labelH;
  const pileH = dock.y - pileY - 6;
  const columns = Math.max(3, Math.round((column - 12) / 200));
  const widest = Math.min(1, (column - 12) / columns / h);
  const rows = Math.max(2, Math.floor((pileH - 22) / (ticket.stubW * widest * 0.86)));
  // A little smaller than would just fit, so that no date ends up under the row below.
  const scale = Math.min(widest, ((pileH - 22) / rows / ticket.stubW) * 0.95);
  const pile = { labelY: pileLabelY, y: pileY, h: pileH, columns, scale, capacity: columns * rows };

  return { width, height, left, column, marquee, tonight: { labelY, slotY }, ticket, strip, pile, dock, labelH, hemY, roomy: true };
}

/** @param room Where to keep the list, on a wide screen that has other things at its edges. */
export function layoutFoyer(
  width: number, height: number, insets: EdgeInsets, room?: { left: number; width: number },
): FoyerLayout {
  if (width >= REGULAR) {
    const across = Math.min(room?.width ?? width, WIDEST);
    return layoutWide(width, height, insets, { left: Math.round(room?.left ?? (width - across) / 2), width: across });
  }
  const column = Math.min(width, 480);
  const left = Math.round((width - column) / 2);
  const margin = Math.round(column * 0.055);
  const top = insets.top + (insets.top > 24 ? 4 : 8);
  const bottom = Math.max(insets.bottom, 12);
  const roomy = Math.min(1, Math.max(0, (height - top - bottom - 540) / 230));

  const marquee = { y: top, h: Math.round(lerp(66, 90, roomy)) };
  const labelH = Math.round(lerp(18, 24, roomy));
  const gap = Math.round(lerp(7, 15, roomy));

  const labelY = marquee.y + marquee.h + gap;
  const slotY = labelY + labelH + 2;
  const w = column - margin * 2;
  const h = Math.round(Math.min(w * 0.46, lerp(114, 158, roomy)));
  const ticket = { x: left + margin, y: slotY + 12, w, h, stubW: Math.round(h * 0.55) };

  const stripLabelY = ticket.y + h + gap + 1;
  const strip = {
    labelY: stripLabelY,
    x: ticket.x,
    y: stripLabelY + labelH + 3,
    h: Math.round(lerp(50, 74, roomy)),
    itemW: Math.round(column * 0.3),
    down: false,
  };

  const buttonH = Math.round(lerp(48, 56, roomy));
  const rowH = Math.round(lerp(34, 42, roomy));
  const dockH = buttonH + rowH + 4;
  const dock = { y: height - bottom - dockH, h: dockH, buttonH, rowH, beside: false };

  const pileLabelY = strip.y + strip.h + gap + 12;
  const pileY = pileLabelY + labelH;
  const pileH = dock.y - pileY - 2;

  // Two columns of big stubs if that still shows six, otherwise three.
  const plan = (columns: number) => {
    const widest = Math.min(1, ((column - 12) / columns / h) * 1.02);
    // Shrink a little if that wins a whole extra row; never so far that the
    // date at the foot of a stub ends up under the row below.
    // On the very shortest phones, two rows of small stubs beat one of large.
    const rows = Math.max(2, Math.floor((pileH - 22) / (ticket.stubW * widest * 0.84)));
    const scale = Math.min(widest, (pileH - 22) / rows / ticket.stubW);
    return { columns, scale, capacity: Math.min(MAX_STUBS, columns * rows) };
  };
  const two = plan(2);
  const pile = { labelY: pileLabelY, y: pileY, h: pileH, ...(two.capacity >= 6 ? two : plan(3)) };

  return {
    width,
    height,
    left,
    column,
    marquee,
    tonight: { labelY, slotY },
    ticket,
    strip,
    pile,
    dock,
    labelH,
    hemY: strip.y + strip.h + gap + 3,
    roomy: false,
  };
}

/**
 * Where the `ordinal`-th stub ever dropped lies. Counting from the first stub
 * (not from the newest) means a new one lands on top of the oldest showing and
 * nothing else in the pile moves.
 */
export function slotFor(ordinal: number, jitter: number, layout: FoyerLayout): Slot {
  const { pile, ticket, column, left } = layout;
  const index = ordinal % pile.capacity;
  const rows = Math.ceil(pile.capacity / pile.columns);
  const row = Math.floor(index / pile.columns);
  const inRow = index % pile.columns;
  const inThisRow = Math.min(pile.columns, pile.capacity - row * pile.columns);
  const stubW = ticket.h * pile.scale;
  const stubH = ticket.stubW * pile.scale;
  const cellW = (column - 12) / pile.columns;
  const spanH = pile.h - stubH - 14;
  const rowPitch = rows > 1 ? Math.min(spanH / (rows - 1), stubH + 12) : 0;
  // Stagger only as far as there is room, or dates disappear under the next row.
  const loose = rows > 1 ? Math.min(1, Math.max(0.25, (rowPitch - stubH) / 10)) : 1;
  // Three independent wobbles from one number, each -1 to 1.
  const wobble = (shift: number) => (((jitter >>> shift) & 63) / 63) * 2 - 1;
  const lean = Math.sign(wobble(3)) || 1;
  const x =
    left + 6 + (column - 12 - inThisRow * cellW) / 2 + cellW * (inRow + 0.5) +
    wobble(6) * Math.max(5, (cellW - stubW) * 0.75);
  return {
    x: Math.min(left + column - stubW / 2 - 2, Math.max(left + stubW / 2 + 2, x)),
    y: pile.y + 6 + stubH / 2 + row * rowPitch + ((inRow % 2 ? 9 : -1) + wobble(12) * 4) * loose,
    turn: lean * (3 + Math.abs(wobble(18)) * (pile.columns > 2 ? 4 : 6)),
  };
}
