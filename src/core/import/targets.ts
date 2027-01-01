/**
 * What a column can be. Each target knows the headings people give it, how to
 * tell it by what is in it, and how to read one of its cells into a row. To add
 * one, write it in `extras.ts`: everything else (the guess, the picker, the
 * preview, the saved spreadsheet's headings) goes by this list.
 */
import { flags } from '@/config/flags';

import type { CalendarDate, Due, Item } from '../types';

import { extraTargets } from './extras';
import { isBlank, isDateCell, textOf, type Cell } from './sheet';
import {
  readDate, readDegrees, readDone, readLink, readOrder, readRating, type DateRead, type Scale,
} from './values';

/** One row of the sheet, part-way to being something on the list. */
export interface RowDraft {
  title?: string;
  item: Partial<Omit<Item, 'id' | 'title'>>;
  /** What the sheet says outright, if anything. */
  done?: boolean;
  doneOn?: Due;
  /** Out of 10. */
  score?: number;
  note?: string;
  link?: string;
  due?: Due;
  order?: number;
}

/** What a reader may need to know besides the cell. */
export interface CellContext {
  today: CalendarDate;
  /** The list's own word for done: "watched". */
  doneWord: string;
  scale: Scale;
  monthFirst: boolean;
  from1904: boolean;
}

export interface Target {
  id: string;
  /** On the label stuck to the column, and the heading when a list is saved. */
  label: string;
  /** What it is for, in the picker. */
  hint: string;
  /** Headings that mean this, lower case, without punctuation. */
  headings: readonly string[];
  /** How likely the contents are to be this, 0 to 1. Given only cells with something in them. */
  fits(cells: readonly Cell[]): number;
  /** How far the contents alone, with no heading to go by, settle it: 0 to 1. */
  alone: number;
  /** Put the cell into the row. Returns what was wrong, to be told to the person. */
  read(cell: Cell, row: RowDraft, context: CellContext): string | null;
}

const share = (cells: readonly Cell[], test: (cell: Cell) => boolean) =>
  cells.length === 0 ? 0 : cells.filter(test).length / cells.length;

const quote = (cell: Cell) => {
  const letters = [...textOf(cell).replace(/\s+/g, ' ').trim()];
  return `“${letters.length > 32 ? `${letters.slice(0, 31).join('')}…` : letters.join('')}”`;
};

const isDate = (cell: Cell) => isDateCell(cell) || (typeof cell === 'string' && readDate(cell) !== null);
const isWords = (cell: Cell) => typeof cell === 'string' && !isDate(cell) && readLink(cell) === null;
const lengthIn = (cell: Cell) => (typeof cell === 'string' ? cell.length : 0);
const distinct = (cells: readonly Cell[]) => (cells.length === 0 ? 0 : new Set(cells.map(textOf)).size / cells.length);

const dayOf = ({ on, at }: DateRead): Due => (at ? { on, at } : { on });
const degrees = (cell: Cell) => typeof cell === 'number' || typeof cell === 'string';

const TARGETS_BUILT_IN: readonly Target[] = [
  {
    id: 'title',
    label: 'Name',
    hint: 'What it is called. Every line needs one.',
    headings: [
      'name', 'title', 'item', 'thing', 'what', 'film', 'movie', 'film name', 'film title', 'movie title', 'book',
      'book title', 'album', 'record', 'recipe', 'recipe name', 'dish', 'meal', 'pub', 'bar', 'place', 'country', 'city', 'ground',
      'stadium', 'club', 'team', 'swim', 'spot', 'walk', 'hill', 'munro', 'mountain', 'gig', 'show', 'series',
      'programme', 'game', 'job', 'task', 'chore', 'present', 'gift', 'restaurant', 'park', 'museum', 'castle',
      'product', 'trip', 'destination', 'experience', 'activity', 'goal', 'to do', 'todo', 'bucket list',
    ],
    alone: 0.45,
    fits: (cells) => share(cells, (cell) => isWords(cell) && lengthIn(cell) <= 120) * (0.4 + 0.6 * distinct(cells)),
    read: (cell, row) => {
      row.title = textOf(cell);
      return null;
    },
  },
  {
    id: 'done',
    label: 'Done',
    hint: 'Yes, y, x, ✓, true, 1 or a date all count as done.',
    headings: [
      'done', 'complete', 'completed', 'finished', 'ticked', 'watched', 'seen', 'read', 'visited', 'been', 'cooked',
      'made', 'played', 'heard', 'listened', 'walked', 'climbed', 'swum', 'tried', 'got', 'bought', 'packed', 'status', 'tick',
    ],
    alone: 0.8,
    fits: (cells) => share(cells, (cell) => !isDate(cell) && readDone(cell) !== null),
    read: (cell, row, { doneWord, monthFirst, from1904, today }) => {
      const done = readDone(cell, doneWord);
      if (done === null) return `${quote(cell)} is neither yes nor no, so it was left out.`;
      if (!isBlank(cell)) row.done = done;
      const date = done ? readDate(cell, { monthFirst, from1904 }) : null;
      if (date && date.on <= today) row.doneOn ??= dayOf(date);
      return null;
    },
  },
  {
    id: 'doneOn',
    label: 'Date done',
    hint: 'The day you did it. It counts towards that day, not today.',
    headings: [
      'date done', 'done on', 'date', 'when', 'date watched', 'watched on', 'watched date', 'watch date', 'date seen',
      'date read', 'read on', 'finished on', 'date finished', 'date completed', 'completed on', 'completion date', 'date visited',
      'visited on', 'visit date', 'date cooked', 'cooked on', 'date played', 'date swum', 'day', 'last watched', 'watched', 'visited',
      'seen', 'read', 'finished', 'completed', 'climbed', 'walked', 'swum', 'cooked', 'done', 'been',
    ],
    alone: 0.85,
    fits: (cells) => share(cells, isDate),
    read: (cell, row, { today, monthFirst, from1904 }) => {
      if (isBlank(cell)) return null;
      const date = readDate(cell, { monthFirst, from1904 });
      if (!date) {
        // "Yes" in a column of dates still says that it was done.
        const done = readDone(cell);
        if (done !== null) row.done ??= done;
        else row.done ??= /\d/.test(textOf(cell)) || undefined;
        return done !== null ? null : `${quote(cell)} is not a whole date, so ${row.done ? 'it is ticked without one' : 'it was left out'}.`;
      }
      if (date.on > today) return `${quote(cell)} has not come yet, so it cannot be the day it was done.`;
      row.doneOn = dayOf(date);
      return null;
    },
  },
  {
    id: 'rating',
    label: 'Rating',
    hint: 'Out of 5, 10 or 100, or stars. Turned into a score out of 10.',
    headings: ['rating', 'score', 'stars', 'my rating', 'my score', 'rated', 'mark', 'marks', 'out of 10', 'out of 5', 'grade'],
    alone: 0.85,
    // Plain small numbers could be anything, so only what is written as a rating counts for much.
    fits: (cells) =>
      share(cells, (cell) => typeof cell === 'string' && /[★⭐🌟]|^\*+$|\/\s*\d|stars?$/iu.test(cell.trim()) && readRating(cell, 10) !== null) ||
      share(cells, (cell) => readRating(cell, 100) !== null) * 0.55,
    read: (cell, row, { scale }) => {
      if (isBlank(cell)) return null;
      const score = readRating(cell, scale);
      if (score === null) return `${quote(cell)} is not a rating out of ${scale}, so it has none.`;
      row.score = score;
      return null;
    },
  },
  {
    id: 'note',
    label: 'Note',
    hint: 'Your own words about it. Only a group with the same list can read them.',
    headings: ['note', 'notes', 'comment', 'comments', 'review', 'thoughts', 'my thoughts', 'remarks', 'memo', 'description', 'why'],
    alone: 0.62,
    fits: (cells) => share(cells, isWords) * (0.5 + 0.5 * Math.min(1, cells.reduce<number>((sum, cell) => sum + lengthIn(cell), 0) / Math.max(1, cells.length) / 30)),
    read: (cell, row) => {
      row.note = textOf(cell);
      return null;
    },
  },
  {
    id: 'due',
    label: 'Due date',
    hint: 'The day it has to be done by. You can be reminded.',
    headings: ['due', 'due date', 'due on', 'due by', 'deadline', 'by when', 'by', 'do by', 'target date', 'needed by', 'planned for'],
    alone: 0.5,
    fits: (cells) => share(cells, isDate),
    read: (cell, row, { monthFirst, from1904 }) => {
      if (isBlank(cell)) return null;
      const date = readDate(cell, { monthFirst, from1904 });
      if (!date) return `${quote(cell)} is not a whole date, so nothing is due.`;
      row.due = dayOf(date);
      return null;
    },
  },
  {
    id: 'section',
    label: 'Section',
    hint: 'The heading it goes under: a course, a league, an aisle.',
    headings: ['section', 'category', 'group', 'genre', 'league', 'division', 'region', 'aisle', 'room', 'course', 'type', 'kind', 'continent'],
    alone: 0,
    fits: (cells) => share(cells, (cell) => lengthIn(cell) > 0 && lengthIn(cell) <= 60),
    read: (cell, row) => {
      row.item.group = textOf(cell);
      return null;
    },
  },
  {
    id: 'detail',
    label: 'Detail',
    hint: 'A second line under the name: a director, an author, a town.',
    headings: [
      'detail', 'details', 'subtitle', 'director', 'author', 'artist', 'writer', 'town', 'area', 'location', 'address', 'where', 'county',
      'ground', 'stadium', 'city', 'brewery', 'quantity', 'amount', 'who for', 'for', 'venue', 'year', 'country',
    ],
    alone: 0,
    fits: (cells) => share(cells, (cell) => !isDateCell(cell) && textOf(cell).length <= 120),
    read: (cell, row) => {
      row.item.subtitle = textOf(cell);
      return null;
    },
  },
  {
    id: 'tags',
    label: 'Tags',
    hint: 'Several words with commas between them.',
    headings: ['tags', 'tag', 'labels', 'label', 'keywords'],
    alone: 0,
    fits: (cells) => share(cells, isWords),
    read: (cell, row) => {
      const tags = textOf(cell).split(/[,;|]/).map((tag) => tag.trim()).filter(Boolean);
      if (tags.length > 0) row.item.tags = tags;
      return null;
    },
  },
  {
    id: 'link',
    label: 'Link',
    hint: 'A web address. Kept as text at the end of the note.',
    headings: ['link', 'links', 'url', 'website', 'web', 'web address', 'web page', 'site', 'imdb', 'letterboxd'],
    alone: 1,
    fits: (cells) => share(cells, (cell) => readLink(cell) !== null),
    read: (cell, row) => {
      if (isBlank(cell)) return null;
      const link = readLink(cell);
      if (!link) return `${quote(cell)} is not a web address, so it was left out.`;
      row.link = link;
      return null;
    },
  },
  {
    id: 'latitude',
    label: 'Latitude',
    hint: 'How far north. With longitude, it puts a pin on the map.',
    headings: ['latitude', 'lat'],
    alone: 0,
    fits: (cells) => share(cells, (cell) => degrees(cell) && readDegrees(cell, 90) !== null),
    read: (cell, row) => {
      if (isBlank(cell)) return null;
      const lat = readDegrees(cell, 90);
      if (lat === null) return `${quote(cell)} is not a latitude, so it has no place on the map.`;
      row.item.lat = lat;
      return null;
    },
  },
  {
    id: 'longitude',
    label: 'Longitude',
    hint: 'How far east. West is a minus number.',
    headings: ['longitude', 'long', 'lng', 'lon'],
    alone: 0,
    fits: (cells) => share(cells, (cell) => degrees(cell) && readDegrees(cell, 180) !== null),
    read: (cell, row) => {
      if (isBlank(cell)) return null;
      const lng = readDegrees(cell, 180);
      if (lng === null) return `${quote(cell)} is not a longitude, so it has no place on the map.`;
      row.item.lng = lng;
      return null;
    },
  },
  {
    id: 'order',
    label: 'Order',
    hint: 'Its place in the queue. 1 goes to the top.',
    headings: ['order', 'rank', 'ranking', 'position', 'priority', 'no', 'number', 'pos', '#'],
    alone: 0,
    fits: (cells) => share(cells, (cell) => readOrder(cell) !== null) * (0.3 + 0.7 * distinct(cells)),
    read: (cell, row) => {
      if (isBlank(cell)) return null;
      const order = readOrder(cell);
      if (order === null) return `${quote(cell)} is not a number, so it goes after the ones that have one.`;
      row.order = order;
      return null;
    },
  },
];

/** The columns that are read, in the order the picker offers them. */
export const TARGETS: readonly Target[] = [...TARGETS_BUILT_IN, ...extraTargets];

/** Those the person may choose. While due dates are off, a column of them is known for what it is and left out. */
export const OFFERED: readonly Target[] = flags.dueDates ? TARGETS : TARGETS.filter(({ id }) => id !== 'due');

export const IGNORE = 'ignore';

export const targetById = (id: string): Target | undefined => TARGETS.find((target) => target.id === id);
