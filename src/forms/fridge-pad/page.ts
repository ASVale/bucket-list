import type { Collection, ItemId, ItemView } from '@/core';

import { dayMonth } from '../shared/dates';
import { breakLines, trimTo, widthOf } from './hand';

/**
 * What is written where on the sheet. Everything takes whole ruled lines, so
 * the writing always sits on the ruling and any line's place is a sum: 200
 * items cost no more to scroll than 20.
 */

export interface Pen {
  /** Width there is to write in, from the margin to the edge of the sheet. */
  width: number;
  /** Height of one ruled line. */
  line: number;
  /** Lettering sizes. */
  title: number;
  small: number;
  heading: number;
  struck: number;
  /** The writing is large: an aisle's count goes under its name when both do not go on a line. */
  large?: boolean;
}

export interface Note {
  kind: 'detail' | 'missed';
  text: string;
  x: number;
  /** Which of the item's lines it is on, from 0. */
  row: number;
  width: number;
}

interface Placed {
  key: string;
  y: number;
  h: number;
}

export type PageLine = Placed &
  (
    | {
        kind: 'heading';
        aisle: string;
        title: string;
        width: number;
        /** How many of the aisle belong on this page, and how many there are in all. */
        count: number;
        total: number;
        /** The count is on a line of its own. */
        under: boolean;
      }
    | { kind: 'item'; item: ItemView; size: number; rows: string[]; widths: number[]; notes: Note[]; pencilled: boolean }
    | { kind: 'lot'; total: number }
  );

export interface Page {
  lines: PageLine[];
  height: number;
}

export interface PageInput {
  collection: Pick<Collection, 'items' | 'kind'>;
  items: readonly ItemView[];
  /** The page of what is left, or of what has been struck. */
  tab: 'todo' | 'done';
  /** Struck (or put back) a moment ago: left where they are until the hand has moved on. */
  fresh: ReadonlySet<ItemId>;
  /** The order things were in before that, so that nothing moves meanwhile. */
  held: readonly ItemId[] | null;
  missed: ReadonlySet<ItemId>;
  /** Came over from the last sheet. */
  usual: ReadonlySet<ItemId>;
  pen: Pen;
}

/** The aisle of things with none, when there are others. */
export const LOOSE = 'Anything else';
const MOST_ROWS = 3;

const isQuantity = /^\d+$/;

/** "× 6", "500 g", "for today": only what the item really says. */
export function detailOf(item: ItemView): string {
  const amount = item.facts?.qty;
  const quantity = amount === undefined || amount === '' ? '' : String(amount);
  const due = !item.dueOn
    ? ''
    : item.due === 'today'
      ? 'for today'
      : `${item.due === 'overdue' ? 'was for' : 'for'} ${dayMonth(item.dueOn)}`;
  return [isQuantity.test(quantity) ? `× ${quantity}` : quantity, item.subtitle, due].filter(Boolean).join(', ');
}

/** Whether something belongs on the page of a tab. */
export const isOn = (tab: PageInput['tab'], item: ItemView) => (item.status === 'done') === (tab === 'done');

interface Aisle {
  /** On this page, whether they belong here or are about to leave it. */
  on: ItemView[];
  total: number;
}

/** Aisles in the order the shop has them, each with its items in the user's order: on the other page, as they were got. */
function aislesOf({ collection, items, tab, fresh, held }: PageInput) {
  const aisles = new Map<string, Aisle>();
  for (const { group } of collection.items) if (group && !aisles.has(group)) aisles.set(group, { on: [], total: 0 });
  const loose: Aisle = { on: [], total: 0 };
  for (const item of items) {
    const name = item.group?.trim();
    let aisle = name ? aisles.get(name) : loose;
    if (!aisle) aisles.set(name!, (aisle = { on: [], total: 0 }));
    aisle.total += 1;
    if (isOn(tab, item) || fresh.has(item.id)) aisle.on.push(item);
  }
  const place = new Map(held?.map((id, index) => [id, index]));
  const at = (item: ItemView) => place.get(item.id) ?? Infinity;
  for (const { on } of [...aisles.values(), loose]) {
    // The latest got comes first in the list, and was written last.
    if (tab === 'done') on.reverse();
    if (held) on.sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
  }
  const named = [...aisles].filter(([, { on }]) => on.length > 0);
  if (loose.on.length > 0) named.push([named.length > 0 ? LOOSE : '', loose]);
  return named;
}

function writeItem(item: ItemView, input: PageInput): Omit<Extract<PageLine, { kind: 'item' }>, 'y'> {
  const { pen, missed, usual } = input;
  // A long name is written smaller before it is written on more lines.
  let size = pen.title;
  if (widthOf(item.title, size) > pen.width * 1.9) size *= 0.86;
  const rows = breakLines(item.title, size, pen.width, MOST_ROWS);
  const widths = rows.map((row) => widthOf(row, size));
  const notes: Note[] = [];
  let row = rows.length - 1;
  let x = widths[row];
  const add = (kind: Note['kind'], text: string, extra: number) => {
    const words = trimTo(text, pen.small, pen.width - extra);
    const width = widthOf(words, pen.small) + extra;
    if (x + 10 + width > pen.width) {
      row += 1;
      x = -10;
    }
    notes.push({ kind, text: words, x: x + 10, row, width });
    x += 10 + width;
  };
  const detail = detailOf(item);
  if (detail) add('detail', detail, 0);
  if (missed.has(item.id) && item.status === 'todo') add('missed', 'missed last time', 10);
  return {
    kind: 'item',
    key: `i:${item.id}`,
    item,
    size,
    rows,
    widths,
    notes,
    pencilled: usual.has(item.id),
    h: (row + 1) * pen.line,
  };
}

export function writePage(input: PageInput): Page {
  const { pen, items, fresh, tab } = input;
  const lines: PageLine[] = [];
  let y = 0;
  const put = (line: PageLine extends infer L ? (L extends PageLine ? Omit<L, 'y'> : never) : never) => {
    lines.push({ ...line, y } as PageLine);
    y += line.h;
  };

  for (const [aisle, { on, total }] of aislesOf(input)) {
    if (aisle) {
      // Room is kept for "12 to get" at the end of the line.
      const room = pen.width - pen.small * 5;
      const full = aisle.toUpperCase();
      // Spaced out as it is written.
      const wide = widthOf(full, pen.heading) + [...full].length * pen.heading * 0.08;
      const under = Boolean(pen.large) && wide > room;
      const title = under ? trimTo(full, pen.heading, pen.width * 0.84) : trimTo(full, pen.heading, room);
      put({
        kind: 'heading',
        key: `h:${aisle}`,
        aisle,
        title,
        width: widthOf(title, pen.heading) + [...title].length * pen.heading * 0.08,
        count: on.filter((item) => isOn(tab, item)).length,
        total,
        under,
        h: pen.line * (under ? 2 : 1),
      });
    }
    for (const item of on) put(writeItem(item, input));
  }
  if (tab === 'todo' && items.length > 0 && fresh.size === 0 && items.every((item) => item.status === 'done')) {
    put({ kind: 'lot', key: 'lot', total: items.length, h: pen.line * 3 });
  }
  return { lines, height: y };
}

/** The ids on a page as they stand, to hold them there. */
export const orderOf = (page: Page): ItemId[] =>
  page.lines.flatMap((line) => (line.kind === 'item' ? [line.item.id] : []));

/** How far what is on screen would move if `before` became `after`. */
export function shiftAt(before: Page, after: Page, top: number): number {
  if (top <= 0) return 0;
  const later = new Map(after.lines.map((line) => [line.key, line.y]));
  for (const line of before.lines) {
    if (line.y < top) continue;
    const y = later.get(line.key);
    if (y !== undefined) return y - line.y;
  }
  return 0;
}

/**
 * Keep a held order going when something joins the page meanwhile (added, or
 * its line taken back out): it goes in front of whatever follows it in the
 * user's own order, and nothing already there changes places.
 */
export function joinOrder(held: readonly ItemId[], theirs: readonly ItemId[]): ItemId[] {
  const order = [...held];
  const known = new Set(held);
  for (let at = theirs.length - 1; at >= 0; at--) {
    if (known.has(theirs[at])) continue;
    const after = theirs[at + 1];
    const place = after === undefined ? order.length : order.indexOf(after);
    order.splice(place < 0 ? order.length : place, 0, theirs[at]);
    known.add(theirs[at]);
  }
  return order;
}
