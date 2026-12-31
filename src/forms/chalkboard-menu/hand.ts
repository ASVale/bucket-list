import { hasRecipe, type Collection, type ItemView } from '@/core';

import { dayMonth } from '../shared/dates';
import { wordsFor } from '../words';

/** The signwriter's judgement: how big to write, where to break, what to say. */

// Advance widths of Caveat Bold for ASCII 32–126, in hundredths of an em, read
// from the font file. Knowing them means a title can be fitted, underlined and
// written out line by line without waiting for a layout pass (and the web has
// no `onTextLayout` at all).
const WIDTHS = [
  24, 21, 24, 56, 45, 60, 56, 12, 33, 33, 36, 45, 20, 33, 20, 33, 45, 45, 45, 45, 45, 43, 47, 45, 45,
  44, 20, 20, 45, 45, 45, 37, 64, 51, 52, 48, 59, 53, 47, 49, 57, 41, 32, 51, 43, 73, 62, 51, 47, 49,
  54, 50, 46, 48, 49, 72, 52, 50, 52, 33, 33, 33, 45, 45, 35, 45, 44, 36, 40, 33, 30, 36, 47, 20, 21,
  37, 18, 57, 46, 36, 38, 38, 36, 35, 33, 37, 33, 52, 34, 34, 32, 33, 33, 33, 45,
];

/** Width of `text` in ems. */
export function ems(text: string): number {
  let sum = 0;
  for (const letter of text.normalize('NFD')) {
    const code = letter.codePointAt(0) ?? 0;
    if (code >= 0x300 && code <= 0x36f) continue; // accents sit on the letter before
    sum += WIDTHS[code - 32] ?? 55;
  }
  return sum / 100;
}

export interface Lettering {
  lines: string[];
  /** Font size. */
  size: number;
  /** Width of each line at that size. */
  widths: number[];
}

/** Split into `count` lines so that the longest is as short as it can be. */
function balance(words: string[], count: number): string[] {
  if (count === 1 || words.length === 1) return [words.join(' ')];
  let best: string[] = [];
  let bestWidth = Infinity;
  for (let first = 1; first <= words.length - 1; first++) {
    const lines = [words.slice(0, first).join(' '), ...balance(words.slice(first), count - 1)];
    const widest = Math.max(...lines.map(ems));
    if (widest < bestWidth) {
      best = lines;
      bestWidth = widest;
    }
  }
  return best;
}

/**
 * The biggest lettering that fits `width`. `caps[n]` is the largest size that
 * may be used on n + 1 lines; ties go to fewer lines.
 */
export function fitLettering(text: string, width: number, caps: number[]): Lettering {
  const words = text.trim().split(/\s+/);
  let best: Lettering | null = null;
  caps.forEach((cap, index) => {
    if (index > 0 && words.length <= index) return;
    const lines = balance(words, index + 1);
    const widest = Math.max(...lines.map(ems)) * 1.04;
    const size = Math.max(16, Math.min(cap, width / widest));
    if (!best || size > best.size + 0.5) {
      best = { lines, size, widths: lines.map((line) => Math.min(width, ems(line) * size)) };
    }
  });
  return best!;
}

/**
 * As big as was wanted, or a little smaller to go into `room`: never smaller
 * than it is written when nobody has asked for bigger words.
 */
export function squeezed(text: string, wanted: number, room: number, grown: number): number {
  return Math.max(wanted / grown, Math.min(wanted, room / (ems(text) * 1.04)));
}

export interface Fit {
  /** With a line break in it when it takes two. */
  text: string;
  size: number;
  /** Two lines are written closer together than one would be. */
  leading?: number;
}

/** Written a little smaller, as a hand would, when the dish is long for its line; over two lines when words are `grown`. */
export function fitDish(title: string, wanted: number, room: number, grown: number): Fit {
  const fits = room / (ems(title) * 1.03);
  if (grown > 1 && fits < wanted * 0.86 && /\s/.test(title.trim())) {
    const two = balance(title.trim().split(/\s+/), 2);
    const size = Math.max(wanted / grown * 0.84, Math.min(wanted, room / (Math.max(...two.map(ems)) * 1.08)));
    return { text: two.join('\n'), size, leading: Math.round(size) };
  }
  // Too long even so: better cut short than too small to read.
  return { text: title, size: fits < wanted * 0.64 ? wanted * 0.84 : Math.min(wanted, fits) };
}

export function hash(text: string): number {
  let value = 2166136261;
  for (let at = 0; at < text.length; at++) value = Math.imul(value ^ text.charCodeAt(at), 16777619);
  value ^= value >>> 15;
  return (Math.imul(value, 2246822519) >>> 0) ^ (value >>> 13);
}

/** A number in -1…1 that is always the same for the same id and trait. */
export function vary(id: string, trait: string): number {
  return ((hash(`${trait}:${id}`) >>> 0) % 2001) / 1000 - 1;
}

/** How this line happened to be written. The same every time it is seen. */
export function handOf(id: string) {
  return {
    tilt: vary(id, 'tilt') * 0.7,
    lift: vary(id, 'lift') * 1.4,
    size: 1 + vary(id, 'size') * 0.045,
    slant: vary(id, 'slant') * 5,
  };
}

const QUARTERS: Record<number, string> = { 0: '', 15: '¼', 30: '½', 45: '¾' };

/** 25 → "25 min", 90 → "1½ hr", 100 → "1 hr 40". */
export function cookingTime(minutes: string | number | undefined): string {
  const value = Number(minutes);
  if (minutes === undefined || minutes === '' || !Number.isFinite(value) || value <= 0) return '';
  const total = Math.round(value);
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const over = total % 60;
  return over in QUARTERS ? `${hours}${QUARTERS[over]} hr` : `${hours} hr ${over}`;
}

/** "(v)" and "(ve)", as menus print them. */
export function dietMark(item: ItemView): string {
  if (item.tags?.includes('vegan')) return '(ve)';
  return item.tags?.includes('veggie') || item.tags?.includes('vegetarian') ? '(v)' : '';
}

export function dueNote(item: ItemView): string {
  if (!item.dueOn) return '';
  if (item.due === 'today') return 'for today';
  return `${item.due === 'overdue' ? 'was for' : 'for'} ${dayMonth(item.dueOn)}`;
}

/** The small line under tonight's special. Only what the item really says. */
export function specialLine(item: ItemView, collection: Collection): string {
  if (item.status === 'done') {
    const when = dayMonth(item.doneAt);
    const word = collection.wording.done;
    return `${word[0].toUpperCase()}${word.slice(1)}${when ? ` ${when}` : ''} · again?`;
  }
  const facts = [
    dueNote(item),
    item.subtitle,
    item.group,
    cookingTime(item.facts?.minutes),
    ...(item.tags ?? []),
  ].filter((fact): fact is string => Boolean(fact));
  if (hasRecipe(item)) facts.splice(3, facts.length, 'recipe');
  return facts.length ? facts.slice(0, 4).join(' · ') : `never ${collection.wording.done} before`;
}

export type MenuRow =
  | { kind: 'course'; key: string; title: string }
  | { kind: 'dish'; key: string; item: ItemView; first: boolean }
  | { kind: 'note'; key: string; text: string; turn?: boolean }
  | { kind: 'cookedHead'; key: string; title: string }
  | { kind: 'cooked'; key: string; item: ItemView }
  | { kind: 'more'; key: string; count: number };

const ROW_HEIGHT: Record<MenuRow['kind'], number> = {
  course: 46,
  dish: 42,
  note: 46,
  cookedHead: 62,
  cooked: 42,
  more: 46,
};

/** Beside the courses on an upright iPad: the name, and the date and score under it. */
const COOKED_TWO_LINES = 64;

/** Room the little recipe card takes up in a line, its gap included. */
const CARD = 20;

interface Written {
  scale: number;
  inner: number;
  grown: number;
}

/** What is said at the end of a dish's line. */
export function asideOf(item: ItemView, first: boolean): string {
  return (item.due !== 'later' && dueNote(item)) || (first ? 'up next' : cookingTime(item.facts?.minutes));
}

/** How the name of a dish still to come is written on its line. */
export function dishFit(item: ItemView, first: boolean, { scale, inner, grown }: Written): Fit {
  const diet = dietMark(item);
  const taken = 17 + 14 + 32 + (ems(asideOf(item, first)) * 20 + ems(diet) * 17) * scale + (diet ? 4 : 0) + (first ? 22 : 0) + (hasRecipe(item) ? CARD : 0);
  return fitDish(item.title, 26 * scale * handOf(item.id).size, inner - taken, grown);
}

/** And of one that has been cooked: with the day at the end of the line, or under it. */
export function cookedFit(item: ItemView, { scale, inner, grown }: Written, under: boolean): Fit {
  const { size } = handOf(item.id);
  if (under) return fitDish(item.title, 25 * scale * size, inner - 34, grown);
  const room = inner - 22 - 14 - 38 - (hasRecipe(item) ? CARD : 0) - (ems(dayMonth(item.doneAt)) * 19 + 37) * scale;
  return fitDish(item.title, 23 * scale * size, room, grown);
}

/** How tall a row is, worked out rather than measured. */
export function rowHeight(row: MenuRow, layout: Written, under: boolean): number {
  const { grown } = layout;
  const one = Math.round((row.kind === 'cooked' && under ? COOKED_TWO_LINES : ROW_HEIGHT[row.kind]) * grown);
  if (grown === 1 || (row.kind !== 'dish' && row.kind !== 'cooked')) return one;
  const { leading } = row.kind === 'dish' ? dishFit(row.item, row.first, layout) : cookedFit(row.item, layout, under);
  if (!leading) return one;
  return under && row.kind === 'cooked' ? one + leading - 6 : Math.max(one, leading * 2 + 14);
}

const LOOSE = '\u0000';

/**
 * The board under the special, top to bottom: courses in the order the
 * collection has them, dishes in queue order within each, then what has been
 * cooked, most recent first.
 */
export function writeMenu(
  upcoming: ItemView[],
  pile: ItemView[],
  collection: Collection,
  /** How many are still to do, tonight's special among them. */
  left: number,
  cookedShown: number,
): MenuRow[] {
  const rows: MenuRow[] = [];
  const courses = new Map<string, ItemView[]>();
  for (const item of collection.items) if (item.group) courses.set(item.group, []);
  courses.set(LOOSE, []);
  for (const item of upcoming) {
    const course = item.group || LOOSE;
    const dishes = courses.get(course);
    if (dishes) dishes.push(item);
    else courses.set(course, [item]);
  }
  // Dishes with no course go last, however the map was filled.
  const loose = courses.get(LOOSE) ?? [];
  courses.delete(LOOSE);
  courses.set(LOOSE, loose);

  const { home, Done } = wordsFor(collection, 'chalkboard-menu');
  const board = home ? 'menu' : 'board';
  const grouped = upcoming.length > loose.length;
  for (const [course, dishes] of courses) {
    if (dishes.length === 0) continue;
    const title = course !== LOOSE ? course : `${grouped ? 'Also on' : 'On'} the ${board}`;
    rows.push({ kind: 'course', key: `course-${course}`, title });
    for (const item of dishes) {
      rows.push({ kind: 'dish', key: item.id, item, first: item.id === upcoming[0].id });
    }
  }

  if (upcoming.length === 0 && left > 0) {
    rows.push({ kind: 'course', key: 'course-rest', title: `On the ${board}` });
    rows.push({ kind: 'note', key: 'rest', text: home ? 'Just the special. Turn over to add more' : 'Just that one. Turn over to add more', turn: true });
  }

  rows.push({ kind: 'cookedHead', key: 'cooked-head', title: Done });
  if (pile.length === 0) rows.push({ kind: 'note', key: 'none', text: 'Nothing yet. The first tick goes here' });
  for (const item of pile.slice(0, cookedShown)) rows.push({ kind: 'cooked', key: item.id, item });
  const hidden = pile.length - cookedShown;
  if (hidden > 0) rows.push({ kind: 'more', key: 'more', count: hidden });
  return rows;
}
