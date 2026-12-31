import { pageFill } from '../engines/board';

/** Stickers across a page held in one hand. */
export const COLUMNS = 4;
/** Over the page marks, the lines that say how to stick one in. */
export const HOW_H = 30;
/** From this width the page is a full-size album's: more across as well as more down. */
const REGULAR = 600;
const MARGIN = 14;
const GAP_X = 8;
const GAP_Y = 7;
/** The tallest a sticker may be for its width. */
const TALLEST = 1.42;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Every measurement of the screen, worked out once from its size. */
export interface Metrics {
  width: number;
  height: number;
  /** How much bigger than usual the words are. */
  grown: number;
  margin: number;
  top: number;
  gridTop: number;
  columns: number;
  /** Most rows a page can have. */
  rows: number;
  slotW: number;
  /** Height of the space the rows share. */
  gridH: number;
  dots: Rect;
  strip: Rect;
  packet: Rect;
}

export interface Insets {
  top: number;
  bottom: number;
}

/**
 * Rows are chosen for two things at once: stickers near their natural shape
 * (a bit taller than wide), and pages that a section fills without leaving a
 * nearly empty one behind.
 */
export function measure(
  width: number,
  height: number,
  insets: Insets,
  sectionTotals: readonly number[],
  grown = 1,
): Metrics {
  if (width >= REGULAR) return measureWide(width, height, insets, sectionTotals, grown);
  // Bigger names want bigger stickers: one fewer across makes them a third as big again.
  const columns = grown > 1 ? COLUMNS - 1 : COLUMNS;
  const compact = height - insets.top - insets.bottom < 640;
  const inner = width - MARGIN * 2;
  const packetH = Math.round((compact ? 52 : 60) * grown);
  const stripH = Math.round((compact ? 42 : 46) * grown);
  const packet = {
    x: MARGIN,
    y: height - Math.max(insets.bottom - 4, 12) - 6 - packetH,
    w: inner,
    h: packetH,
  };
  const strip = { x: MARGIN, y: packet.y - 12 - stripH, w: inner, h: stripH };
  const dots = { x: MARGIN, y: strip.y - 4 - 22, w: inner, h: 22 };
  const top = insets.top + 4;
  const gridTop = top + Math.round(62 * grown) + 12;
  const available = dots.y - HOW_H * grown - 6 - gridTop;

  const slotW = (inner - GAP_X * (columns - 1)) / columns;
  let best = { rows: 3, score: -Infinity };
  for (let rows = 2; rows <= 8; rows++) {
    const slotH = (available - GAP_Y * (rows - 1)) / rows;
    const shape = slotH / slotW;
    if (shape < 0.94) break;
    const score =
      pageFill(sectionTotals, rows * columns) - Math.abs(shape - 1.22) * 0.4 - (shape > 1.5 ? 1 : 0);
    if (score > best.score) best = { rows, score };
  }

  return {
    width,
    height,
    grown,
    margin: MARGIN,
    top,
    gridTop,
    columns,
    rows: best.rows,
    slotW,
    gridH: available,
    dots,
    strip,
    packet,
  };
}

/**
 * An iPad's page. Columns and rows are chosen together, so that the pages the
 * sections really make are covered from the heading to the foot.
 */
function measureWide(
  width: number,
  height: number,
  insets: Insets,
  sectionTotals: readonly number[],
  grown: number,
): Metrics {
  const margin = 24;
  const inner = width - margin * 2;
  const low = height < 1000;
  const foot = height - Math.max(insets.bottom - 4, 12) - 6;
  // Lying down, the packet goes beside the wanted strip and leaves the height to the stickers.
  const packetW = low ? Math.round(inner * 0.4) : inner;
  const packet = { x: margin + inner - packetW, y: foot - Math.round(64 * grown), w: packetW, h: Math.round(64 * grown) };
  const stripH = Math.round((low ? 56 : 54) * grown);
  const strip = low
    ? { x: margin, y: foot - 4 - stripH, w: inner - packetW - 14, h: stripH }
    : { x: margin, y: packet.y - 14 - stripH, w: inner, h: stripH };
  const dots = { x: margin, y: Math.min(strip.y, packet.y) - 6 - 24, w: inner, h: 24 };
  const top = insets.top + 4;
  const gridTop = top + Math.round(62 * grown) + 14;
  const available = dots.y - HOW_H * grown - 8 - gridTop;

  const totals = sectionTotals.length > 0 ? sectionTotals : [24];
  let best = { columns: COLUMNS, rows: 3, slotW: 0, score: -Infinity };
  // Bigger names want bigger stickers.
  const most = grown > 1 ? Math.max(COLUMNS - 1, Math.floor(measureWide(width, height, insets, sectionTotals, 1).columns / grown)) : 7;
  for (let columns = Math.min(COLUMNS, most); columns <= most; columns++) {
    const slotW = (inner - GAP_X * (columns - 1)) / columns;
    for (let rows = 2; rows <= 8; rows++) {
      const shape = (available - GAP_Y * (rows - 1)) / rows / slotW;
      if (shape < 0.94) break;
      // How much of the height each section's fullest page covers.
      const covered = totals.map((total) => {
        const used = Math.ceil(Math.min(total, rows * columns) / columns);
        const slotH = Math.min((available - GAP_Y * (used - 1)) / used, slotW * TALLEST);
        return (used * slotH + GAP_Y * (used - 1)) / available;
      });
      const score =
        pageFill(totals, rows * columns) +
        covered.reduce((sum, one) => sum + one, 0) / covered.length -
        Math.abs(shape - 1.22) * 0.4 -
        Math.max(0, slotW - 140 * grown) / 80;
      if (score > best.score) best = { columns, rows, slotW, score };
    }
  }
  const { columns, rows, slotW } = best;
  return { width, height, grown, margin, top, gridTop, columns, rows, slotW, gridH: available, dots, strip, packet };
}

/**
 * Where the nth slot of a page sits on the screen. A page with fewer rows than
 * the most possible gets taller stickers, so it still fills the paper.
 */
export function slotRect(m: Metrics, indexOnPage: number, countOnPage: number): Rect {
  const rows = Math.max(1, Math.ceil(countOnPage / m.columns));
  // On a wide page a short last row is shared out among the others: 20 is four fives.
  const columns = m.columns > COLUMNS ? Math.max(COLUMNS, Math.ceil(countOnPage / rows)) : m.columns;
  const slotW = columns === m.columns ? m.slotW : (m.packet.x + m.packet.w - m.margin - GAP_X * (columns - 1)) / columns;
  const h = Math.min((m.gridH - GAP_Y * (rows - 1)) / rows, slotW * TALLEST);
  const column = indexOnPage % columns;
  const row = Math.floor(indexOnPage / columns);
  return {
    x: m.margin + column * (slotW + GAP_X),
    y: m.gridTop + row * (h + GAP_Y),
    w: slotW,
    h,
  };
}
