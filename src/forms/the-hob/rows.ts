import type { ItemView } from '@/core';

import { BOARDS, SILL } from './measures';
import { answerRoom, type HobLayout } from './layout';
import type { Words } from './wording';

/** What is down the page, a line at a time. Every dish is on it: nothing is counted and left out. */
export type HobRow =
  | { kind: 'big'; key: string }
  | { kind: 'caption'; key: string }
  | { kind: 'dish'; key: string; item: ItemView; rank: number; on: 'hob' | 'board'; quiet: boolean; which: number }
  | { kind: 'spare'; key: string; free: number }
  | { kind: 'sill'; key: string }
  | { kind: 'head'; key: string; text: string; note?: string; which: number }
  | { kind: 'plates'; key: string; items: ItemView[]; first: boolean }
  | { kind: 'end'; key: string; text: string; add: boolean };

/** Rings on the hob besides the big one. */
export const RINGS = 3;

export function toDoRows({ big, upcoming, unknown, rest, asked, total, words }: {
  /** The big ring is part of the list, not beside it. */
  big: boolean;
  upcoming: readonly ItemView[];
  /** Set aside by a filter, as nobody has written down what it asks about. */
  unknown: readonly ItemView[];
  /** Ids that are on a ready-made set and not on the shortlist. */
  rest: ReadonlySet<string>;
  asked: { fits: number } | null;
  total: number;
  words: Words;
}): HobRow[] {
  const rows: HobRow[] = [];
  if (big) rows.push({ kind: 'big', key: 'big' });
  if (total === 0) return [...rows, { kind: 'spare', key: 'spare', free: RINGS }, { kind: 'sill', key: 'sill' }];
  let which = 0;
  const dish = (item: ItemView, on: 'hob' | 'board', quiet = false) => {
    which++;
    rows.push({ kind: 'dish', key: item.id, item, rank: item.rank ?? 0, on, quiet, which: which % BOARDS });
  };
  const mine = upcoming.filter(({ id }) => !rest.has(id));
  const others = upcoming.filter(({ id }) => rest.has(id));
  const up = (mine.length > 0 ? mine : others).slice(0, RINGS);
  if (up.length > 0) rows.push({ kind: 'caption', key: 'caption' });
  for (const item of up) dish(item, 'hob');
  if (up.length < RINGS) rows.push({ kind: 'spare', key: 'spare', free: RINGS - up.length });
  rows.push({ kind: 'sill', key: 'sill' });
  const head = (key: string, text: string, note?: string) => rows.push({ kind: 'head', key, text, note, which: which % BOARDS });
  const later = mine.slice(RINGS);
  if (later.length > 0) head('later', words.waiting);
  for (const item of later) dish(item, 'board');
  const beyond = mine.length > 0 ? others : others.slice(RINGS);
  if (beyond.length > 0) head('rest', words.rest, String(beyond.length));
  for (const item of beyond) dish(item, 'board', true);
  if (unknown.length > 0) head('unknown', words.unknown, words.unknownWhy);
  for (const item of unknown) dish(item, 'board', true);
  rows.push({ kind: 'end', key: 'end', text: asked ? words.endFits(asked.fits, total) : words.end(total), add: !asked });
  return rows;
}

export function doneRows({ big, fits, unknown, asked, total, columns, words }: {
  big: boolean;
  fits: readonly ItemView[];
  unknown: readonly ItemView[];
  asked: boolean;
  total: number;
  columns: number;
  words: Words;
}): HobRow[] {
  const rows: HobRow[] = [];
  if (big) rows.push({ kind: 'big', key: 'big' }, { kind: 'sill', key: 'sill' });
  const shelve = (items: readonly ItemView[], key: string, first: boolean) => {
    for (let at = 0; at < items.length; at += columns) {
      const row = items.slice(at, at + columns);
      rows.push({ kind: 'plates', key: `${key}-${row[0].id}`, items: row, first: first && at === 0 });
    }
  };
  if (total === 0) return [...rows, { kind: 'plates', key: 'bare', items: [], first: true }];
  shelve(fits, 'plates', true);
  if (unknown.length > 0) {
    rows.push({ kind: 'head', key: 'unknown', text: words.unknown, note: words.unknownWhy, which: 0 });
    shelve(unknown, 'unknown', fits.length === 0);
  }
  rows.push({ kind: 'end', key: 'end', text: asked ? words.endFits(fits.length, total) : words.endDone(total), add: false });
  return rows;
}

export function heightOf(row: HobRow, layout: HobLayout, answers: number): number {
  switch (row.kind) {
    case 'big': return layout.hob.h + 14 + answerRoom(layout, answers);
    case 'caption': return Math.round((layout.wide ? 32 : 26) * layout.grow);
    case 'dish': return layout.row;
    case 'spare': return layout.row;
    case 'sill': return SILL;
    case 'head': return Math.round((row.note && row.note.length > 5 ? 56 : 42) * layout.grow);
    case 'plates': return layout.rack.row;
    case 'end': return Math.round((row.add ? 104 : 64) * layout.grow);
  }
}

/** Where each line is, from the top of the page. */
export function placeRows(rows: readonly HobRow[], layout: HobLayout, answers: number): { length: number; offset: number }[] {
  const places: { length: number; offset: number }[] = [];
  let offset = 0;
  for (const row of rows) {
    const length = heightOf(row, layout, answers);
    places.push({ length, offset });
    offset += length;
  }
  return places;
}
