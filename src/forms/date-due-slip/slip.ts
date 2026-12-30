import type { ItemView } from '@/core';

import type { Row } from '../engines/rows';
import { dayMonth } from '../shared/dates';

/** One ruled line of the slip. Every line is the same height. */
export type Line =
  | { kind: 'book'; key: string; row: Row }
  | { kind: 'blank'; key: string }
  /** The last of the blank lines the "all returned" stamp is struck across. */
  | { kind: 'finished'; key: string };

/**
 * The slip as a real one fills up: the oldest date at the top, the book on
 * loan under the newest, then the books waiting, then unused lines. Ticking
 * the book on loan therefore leaves its row exactly where it is.
 */
export function slipLines(todo: readonly Row[], done: readonly Row[], fill: number): Line[] {
  const book = (row: Row): Line => ({ kind: 'book', key: row.id, row });
  const lines: Line[] = [...done].reverse().map(book);
  lines.push(...todo.map(book));
  const blanks = Math.max(3, Math.ceil(fill) - todo.length);
  for (let i = 0; i < blanks; i++) {
    const last = done.length > 0 && todo.length === 0 && i === 2;
    lines.push({ kind: last ? 'finished' : 'blank', key: `blank-${i}` });
  }
  return lines;
}

/** Which line a to-do row is on, or -1. */
export function lineOf(id: string | undefined, lines: readonly Line[]): number {
  return id === undefined ? -1 : lines.findIndex((line) => line.key === id);
}

export interface BackBy {
  text: string;
  late: boolean;
}

/** What the librarian has pencilled in, if the book has a date to be back by. */
export function backBy(item: ItemView, by = 'back by', today = 'back today'): BackBy | null {
  if (!item.dueOn || item.status === 'done') return null;
  // Noon, so that no time zone can move a calendar day to the one before.
  const day = dayMonth(`${item.dueOn}T12:00:00`);
  if (!day) return null;
  if (item.due === 'overdue') return { text: `was due ${day}`, late: true };
  if (item.due === 'today') return { text: item.dueAt ? `${by} ${item.dueAt}` : today, late: false };
  return { text: `${by} ${day}`, late: false };
}

/** Three letters of the author, as on a spine label: "George Eliot" is ELI. */
export function shelfMark(item: ItemView): string {
  const words = (item.subtitle ?? item.title).split(/\s+/).filter(Boolean);
  const from = item.subtitle ? (words[words.length - 1] ?? '') : (words.find((word) => !/^(the|an?)$/i.test(word)) ?? '');
  return from.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 3).toUpperCase();
}

/** "1871, 880 pages", or as much of it as is known. */
export function imprint(item: ItemView): string {
  const { year, pages } = item.facts ?? {};
  return [year, pages ? `${pages} pages` : null].filter(Boolean).join(', ');
}

/** How wide a typed line comes out, in ems. Special Elite is not quite fixed-width. */
export function typedWidth(text: string): number {
  let width = 0;
  for (const letter of text) {
    if (/[\s'’.,:;!()]/.test(letter)) width += 0.33;
    else if (/[elstJzj]/.test(letter)) width += 0.54;
    else if (/[mwMHNWRE&x-]/.test(letter)) width += 0.68;
    else width += 0.61;
  }
  return width;
}

/** A small, steady number from an id, so each row keeps its own crookedness. */
export function seedOf(id: string): number {
  let value = 11;
  for (let i = 0; i < id.length; i++) value = (value * 33 + id.charCodeAt(i)) >>> 0;
  return value;
}

/** The `n`th steady number from -1 to 1 for this id. */
export function wobble(id: string, n = 0): number {
  const mixed = Math.imul(seedOf(id) ^ (n * 0x9e3779b1), 0x85ebca6b) >>> 0;
  return ((mixed ^ (mixed >>> 15)) >>> 0) % 2001 / 1000 - 1;
}
