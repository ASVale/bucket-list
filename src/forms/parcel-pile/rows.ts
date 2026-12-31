import type { CalendarDate, ItemId, ItemView } from '@/core';

import { wantedBy, type Wanted } from './days';
import { fitHand, type Fitted } from './hand';
import { hashOf, leanOf } from './seed';

/**
 * What is on the shelves, worked out as rows so that a long list only draws the
 * ones in view. To find: a pile to each person, whoever is wanted soonest first.
 * Wrapped: shelves of them, newest first, a label where each year begins.
 */

/** A pile with no name on it. */
export const NOBODY = '';
export const groupOf = (item: ItemView): string => item.group?.trim() ?? NOBODY;

export interface Person {
  /** As it is on the items; `NOBODY` for those without one. */
  id: string;
  /** Which roll is theirs. */
  paper: number;
  /** Still to find, and on the pile. */
  left: number;
  wrapped: number;
  /** The soonest day anything of theirs is wanted. */
  soonest: (Wanted & { occasion?: string }) | null;
}

const occasionOf = (item: ItemView): string | undefined =>
  typeof item.facts?.occasion === 'string' && item.facts.occasion.trim() ? item.facts.occasion.trim() : undefined;

/** Everybody on the list. Whoever is wanted soonest comes first; then those with something to find; then the rest. */
export function peopleOf(items: readonly ItemView[], order: readonly { group?: string }[], today: CalendarDate, home: boolean): Person[] {
  const people = new Map<string, Person>();
  // Papers go by the list's own order, so that nobody's changes as things are ticked.
  for (const { group } of [...order, ...items]) {
    const id = group?.trim() ?? NOBODY;
    if (!people.has(id)) people.set(id, { id, paper: people.size, left: 0, wrapped: 0, soonest: null });
  }
  for (const item of items) {
    const person = people.get(groupOf(item))!;
    if (item.status === 'done') {
      person.wrapped++;
      continue;
    }
    person.left++;
    const wanted = wantedBy(item, today, home);
    if (wanted && (!person.soonest || wanted.on < person.soonest.on)) person.soonest = { ...wanted, occasion: occasionOf(item) };
  }
  const place = ({ id, left, soonest }: Person) => (left === 0 ? '9' : id === NOBODY ? '8' : (soonest?.on ?? '7'));
  return [...people.values()]
    .filter(({ left, wrapped }) => left + wrapped > 0)
    .sort((a, b) => (place(a) < place(b) ? -1 : place(a) > place(b) ? 1 : a.paper - b.paper));
}

export interface BoxSpec {
  item: ItemView;
  paper: number;
  /** Its place on the shelf row, and its size. */
  x: number;
  w: number;
  h: number;
  tilt: number;
  /** How wide its sheets are painted: the widest there is of its kind. */
  cut: number;
  /** Which way it was done up: 0 string, 1 a taped box, 2 a folded end. */
  kind: number;
  /** The felt-tip: the name of it, and the pencil under that. */
  name: Fitted;
  under: string;
  /** How tall the paper to wrap it in is painted: more than any parcel, so that one length does for all of them. */
  sheet: number;
  /** What is on the stamp; empty when nobody has guessed. */
  price: string;
  flat?: true;
}

export interface GiftSpec {
  item: ItemView;
  paper: number;
  x: number;
  w: number;
  h: number;
  shape: GiftShape;
  /** On the first of each year, the year. */
  year?: string;
}

export type Row =
  | { kind: 'head'; key: string; h: number; person: Person }
  | { kind: 'boxes'; key: string; h: number; boxes: BoxSpec[] }
  | { kind: 'plank'; key: string; h: number }
  | { kind: 'rest'; key: string; h: number }
  | { kind: 'gifts'; key: string; h: number; gifts: GiftSpec[] };

export const HEAD_H = 74;
export const PLANK_H = 50;
export const REST_H = 78;
/** Room at the right of a box for the end of the wrapping paper, and its stamp. */
export const TUCK = 18;
export const STAMP = { w: 44, h: 52 };

/** "£30": nothing is claimed that nobody wrote down. */
export const priceOf = (item: ItemView): string => {
  const price = item.facts?.price;
  if (typeof price === 'string') return price.trim().slice(0, 6);
  return typeof price === 'number' && price > 0 ? `£${Math.round(price)}` : '';
};

const KINDS = 3;

function boxOf(item: ItemView, paper: number, x: number, room: number, under: string, flat: boolean, large: boolean, cut: number, grown: number): BoxSpec {
  const hash = hashOf(item.id);
  // Three widths, so that a pile has steps in it and the paper need only be drawn three times.
  const w = Math.round(room - (hash % 3) * 7);
  const price = flat ? '' : priceOf(item);
  // Clear of the stamp, and of the string where there is none.
  const width = w - 14 - (flat ? 14 : TUCK + 8 + (price ? STAMP.w + 18 : 64));
  // Bigger words may take a line more, and the parcel is as much taller.
  const more = grown > 1 ? 1 : 0;
  const name = fitHand(item.title, flat
    ? { width, lines: 1 + more, max: 19 * grown, min: 15 * grown }
    : { width, lines: 2 + more, max: (large ? 27 : 25) * grown, min: 18 * grown });
  const usual = flat ? 40 : name.lines.length > 1 ? (large ? 98 : 92) : large ? 78 : 70;
  const h = Math.round(usual * grown + Math.max(0, name.lines.length - (flat ? 1 : 2)) * name.size);
  return {
    item, paper, w, h, name, under, price, sheet: Math.round(104 * grown + more * 26),
    x: x + Math.round((hash >>> 5) % (room - w + 1)),
    tilt: flat ? leanOf(item.id, 0.35) : leanOf(item.id, 0.55),
    cut,
    kind: (hash >>> 9) % KINDS,
    ...(flat ? { flat: true as const } : {}),
  };
}

export interface PileRoom {
  width: number;
  across: number;
  /** How much bigger than usual the words are. */
  grown?: number;
}

const GAP = 10;

/** Laid like bricks, so that no two joins are in line. */
function lay(items: readonly ItemView[], room: PileRoom, make: (item: ItemView, x: number, w: number, cut: number) => BoxSpec, key: string): Row[] {
  const rows: Row[] = [];
  const widest = Math.round((room.width - GAP) * 0.54);
  for (let at = 0; at < items.length; at += room.across) {
    const own = items.slice(at, at + room.across);
    const first = own.length < 2 ? room.width : (at / room.across) % 2 ? Math.round((room.width - GAP) * 0.46) : widest;
    const boxes = own.map((item, n) => make(item, n ? first + GAP : 0, n ? room.width - first - GAP : first, own.length < 2 ? room.width : widest));
    // Two that share a row hold up the same row above.
    const h = Math.max(...boxes.map((box) => box.h));
    rows.push({ kind: 'boxes', key: `${key}${own[0].id}`, h, boxes: boxes.map((box) => ({ ...box, h })) });
  }
  return rows;
}

export interface PileInput {
  people: readonly Person[];
  /** On the pile, in the order of the queue. */
  shortlist: readonly ItemView[];
  rest: readonly ItemView[];
  /** Wrapped a moment ago, and left where they were until the person looks away: the item, and its place in its pile. */
  justWrapped: ReadonlyMap<ItemId, number>;
  done: readonly ItemView[];
  only: string | null;
  room: PileRoom;
  under(item: ItemView): string;
}

export function pileRows({ people, shortlist, rest, justWrapped, done, only, room, under }: PileInput): Row[] {
  const rows: Row[] = [];
  const paperOf = new Map(people.map(({ id, paper }) => [id, paper]));
  const large = room.width >= 420 && room.across === 1;
  const { grown = 1 } = room;
  for (const person of people) {
    if (only !== null && person.id !== only) continue;
    const pile = pileOf(person.id, shortlist, done, justWrapped);
    if (pile.length === 0) continue;
    rows.push({ kind: 'head', key: `head ${person.id}`, h: Math.round(HEAD_H * grown), person });
    rows.push(...lay(pile, room, (item, x, w, cut) => boxOf(item, person.paper, x, w, under(item), false, large, cut, grown), ''));
    rows.push({ kind: 'plank', key: `plank ${person.id}`, h: PLANK_H });
  }
  const others = only === null ? rest : rest.filter((item) => groupOf(item) === only);
  if (others.length > 0) {
    rows.push({ kind: 'rest', key: 'rest', h: Math.round(REST_H * grown) });
    rows.push(...lay(others, room, (item, x, w, cut) => boxOf(item, paperOf.get(groupOf(item)) ?? 0, x, w, under(item), true, false, cut, grown), 'flat '));
    rows.push({ kind: 'plank', key: 'plank rest', h: PLANK_H });
  }
  return rows;
}

/** One person's pile, with what has just been wrapped still in its place. */
export function pileOf(id: string, shortlist: readonly ItemView[], done: readonly ItemView[], justWrapped: ReadonlyMap<ItemId, number>): ItemView[] {
  const pile = shortlist.filter((item) => groupOf(item) === id);
  done
    .filter((item) => justWrapped.has(item.id) && groupOf(item) === id)
    .sort((a, b) => justWrapped.get(a.id)! - justWrapped.get(b.id)!)
    .forEach((item) => pile.splice(justWrapped.get(item.id)!, 0, item));
  return pile;
}

export type GiftShape = 'box' | 'tall' | 'soft' | 'bottle' | 'envelope';

/** What it is gives it away, as it does under any amount of paper. */
export function shapeOf(item: ItemView): GiftShape {
  const title = item.title.toLowerCase();
  if (/\b(tickets?|voucher|class|lesson|weekend|trip|night|subscription|membership|book token)\b/.test(title)) return 'envelope';
  if (/\b(wine|whisky|gin|rum|port|champagne|prosecco|bottle|olive oil)\b/.test(title)) return 'bottle';
  if (/\b(socks|slippers|throw|robe|scarf|jumper|blanket|gloves|hat|pyjamas|dressing gown|cushion|t-shirt)\b/.test(title)) return 'soft';
  return hashOf(item.id) % 3 === 0 ? 'tall' : 'box';
}

/** Width and height of each, as a share of its place. */
const SHAPES: Record<GiftShape, [w: number, h: number]> = {
  box: [0.94, 0.62], tall: [0.7, 0.84], soft: [0.98, 0.6], bottle: [0.46, 0.96], envelope: [0.98, 0.58],
};
/** Under each, for the tag that hangs in front. */
export const TAG_H = 78;
export const BOW_ROOM = 30;

export function giftRows(done: readonly ItemView[], people: readonly Person[], only: string | null, room: { width: number; across: number }): Row[] {
  const paperOf = new Map(people.map(({ id, paper }) => [id, paper]));
  const rows: Row[] = [];
  const mine = only === null ? done : done.filter((item) => groupOf(item) === only);
  const yearOf = (item: ItemView | undefined) => {
    const at = item?.doneAt ? new Date(item.doneAt) : null;
    return at && !Number.isNaN(at.getTime()) ? String(at.getFullYear()) : '';
  };
  const place = Math.floor((room.width - GAP * (room.across - 1)) / room.across);
  for (let at = 0; at < mine.length; at += room.across) {
    const gifts = mine.slice(at, at + room.across).map((item, n): GiftSpec => {
      const shape = shapeOf(item);
      const [w, h] = SHAPES[shape];
      const year = yearOf(item);
      return {
        item, paper: paperOf.get(groupOf(item)) ?? 0, x: n * (place + GAP), w: Math.round(place * w), h: Math.round(Math.min(place, 190) * h), shape,
        ...(year && year !== yearOf(mine[at + n - 1]) ? { year } : {}),
      };
    });
    const tallest = Math.max(...gifts.map(({ h }) => h));
    rows.push({ kind: 'gifts', key: `gifts ${gifts[0].item.id}`, h: BOW_ROOM + tallest + 34 + PLANK_H, gifts });
  }
  return rows;
}

/** How far down each row begins. */
export function topsOf(rows: readonly { h: number }[]): number[] {
  const tops: number[] = [];
  let at = 0;
  for (const { h } of rows) {
    tops.push(at);
    at += h;
  }
  return tops;
}
