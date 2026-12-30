/**
 * Reads what Letterboxd gives a member who asks for their data: a zip of CSV
 * files, or some of the files out of it. README.md says what is known about
 * them. Missing files, extra columns and columns in another order are all fine.
 */
import { readSeparated, separatorOf } from '../import/csv';
import { decodeText } from '../import/decode';
import { SheetError, type ProblemWords, type ReadProblem } from '../import/problem';
import { checkSize, isZip } from '../import/read';
import { textOf, type Sheet } from '../import/sheet';
import type { Job } from '../import/slices';
import { openZip, type Zip } from '../import/zip';
import type { CalendarDate } from '../types';

import {
  filmKey, readDay, readFilmLink, readReview, readStars, readTags, readTitle, readYear, type Film,
} from './film';

export const PARTS = ['watched', 'diary', 'ratings', 'reviews', 'watchlist'] as const;
export type Part = (typeof PARTS)[number];

/** Films read from one file, and in all. */
export const MOST_FILMS = 10_000;

/** One of the files, opened. */
export interface Leaf {
  /** As the file was called. */
  name: string;
  /** Null when neither its name nor its headings give it away: ask. */
  part: Part | null;
  sheet: Sheet;
}

export interface GivenFile {
  name: string;
  bytes: Uint8Array;
}

const HEADINGS = {
  date: ['date'],
  title: ['name', 'title'],
  year: ['year'],
  link: ['letterboxd uri', 'letterboxduri', 'uri', 'url'],
  stars: ['rating'],
  tags: ['tags'],
  day: ['watched date', 'watcheddate'],
  review: ['review'],
} as const;
type Heading = keyof typeof HEADINGS;

/** Which column is which, by the first row. −1 for one that is not there. */
function columnsOf(sheet: Sheet): Record<Heading, number> {
  const first = (sheet.rows[0]?.cells ?? []).map((cell) => textOf(cell).trim().toLowerCase());
  const place = (names: readonly string[]) => first.findIndex((heading) => names.includes(heading));
  return {
    date: place(HEADINGS.date), title: place(HEADINGS.title), year: place(HEADINGS.year), link: place(HEADINGS.link),
    stars: place(HEADINGS.stars), tags: place(HEADINGS.tags), day: place(HEADINGS.day), review: place(HEADINGS.review),
  };
}

/** Which file it is. The headings settle it except between the two that have the same ones. */
function partOf(sheet: Sheet, name: string): Part | null | undefined {
  const columns = columnsOf(sheet);
  if (columns.title < 0 || (columns.link < 0 && columns.year < 0)) return undefined;
  if (columns.review >= 0) return 'reviews';
  if (columns.day >= 0) return 'diary';
  if (columns.stars >= 0) return 'ratings';
  if (/watchlist/i.test(name)) return 'watchlist';
  return /watched/i.test(name) ? 'watched' : null;
}

/** Folders in the zip that hold other things under the same file names. */
const ELSEWHERE = /(?:^|\/)(?:deleted|orphaned|likes|lists|__macosx)\//;

function whereIn(zip: Zip, part: Part): string | undefined {
  const file = `${part}.csv`;
  if (zip.has(file)) return file;
  // Zipped up again from a folder, everything is one folder down.
  return zip.names().find((name) => name.endsWith(`/${file}`) && !ELSEWHERE.test(name));
}

/** Is this what Letterboxd hands over? Asked by the spreadsheet page of any zip that is not a workbook. */
export const isLetterboxdZip = (zip: Zip): boolean => PARTS.some((part) => whereIn(zip, part) !== undefined);

function* readLeaf(bytes: Uint8Array, name: string): Job<Sheet> {
  const text = decodeText(bytes);
  return yield* readSeparated(text, name, separatorOf(text, 'file') ?? ',', true, MOST_FILMS + 1);
}

/** The files, opened. Throws a `SheetError` if there is nothing of Letterboxd's in any of them. */
export function* readExport(files: readonly GivenFile[]): Job<Leaf[]> {
  const leaves: Leaf[] = [];
  try {
    for (const { name, bytes } of files) {
      checkSize(bytes.length);
      if (bytes.length === 0) continue;
      if (isZip(bytes)) {
        const zip = openZip(bytes);
        for (const part of PARTS) {
          const where = whereIn(zip, part);
          if (where) leaves.push({ name: `${part}.csv`, part, sheet: yield* readLeaf(yield* zip.open(where), part) });
        }
        continue;
      }
      if (bytes.subarray(0, 4096).includes(0)) throw new SheetError('not-letterboxd');
      const sheet = yield* readLeaf(bytes, name);
      const part = partOf(sheet, name);
      if (part !== undefined) leaves.push({ name, part, sheet });
    }
  } catch (error) {
    throw error instanceof SheetError ? error : new SheetError('damaged');
  }
  if (leaves.length === 0) throw new SheetError('not-letterboxd');
  return leaves;
}

export interface Library {
  films: Film[];
  /** Lines that were read, by file. A file that was not there is missing. */
  lines: Partial<Record<Part, number>>;
  /** Lines with no film on them. */
  nameless: number;
  /** Ratings and days that made no sense, and were left out. */
  unread: number;
  /** Reviews too long to keep whole. */
  shortened: number;
  /** Earlier reviews of a film reviewed again since. Only the latest comes in. */
  olderReviews: number;
  /** Lines or films past the most that are read. */
  over: number;
}

interface Draft {
  film: Film;
  /** From ratings.csv: how it is rated now, whatever the diary said at the time. */
  settled?: number;
  /** The latest rating in the diary, and its day. */
  rated?: { on: string; stars: number };
  reviewed?: { on: string; html: string };
}

/** The files put together: one film once, with everything any of them says about it. */
export function* filmsOf(leaves: readonly Leaf[], today: CalendarDate): Job<Library> {
  const library: Library = { films: [], lines: {}, nameless: 0, unread: 0, shortened: 0, olderReviews: 0, over: 0 };
  const drafts = new Map<string, Draft>();
  // The same review is not counted against itself if a file was given twice.
  const leavesByPart = new Map(leaves.map((leaf) => [leaf.part, leaf]));

  for (const part of PARTS) {
    const leaf = leavesByPart.get(part);
    if (!leaf) continue;
    const columns = columnsOf(leaf.sheet);
    const rows = leaf.sheet.rows.slice(1);
    library.lines[part] = rows.length;
    library.over += leaf.sheet.rowsOver;
    for (let at = 0; at < rows.length; at++) {
      if (at % 200 === 199) yield;
      const cell = (heading: Heading) => (columns[heading] < 0 ? '' : textOf(rows[at].cells[columns[heading]]));
      const title = readTitle(cell('title'));
      if (!title) {
        library.nameless++;
        continue;
      }
      const year = readYear(cell('year'));
      const key = filmKey({ title, year });
      let draft = drafts.get(key);
      if (!draft) {
        if (drafts.size >= MOST_FILMS) {
          library.over++;
          continue;
        }
        draft = { film: { title, ...(year && { year }), seen: false, days: [] } };
        drafts.set(key, draft);
      }
      const { film } = draft;
      if (part !== 'watchlist') film.seen = true;
      // In the diary and the reviews the address is of the member's own page, so it is not kept.
      if (part !== 'diary' && part !== 'reviews') film.link ??= readFilmLink(cell('link'));

      const starsSaid = cell('stars').trim();
      const stars = readStars(starsSaid);
      if (starsSaid && !stars) library.unread++;
      if (part === 'ratings') draft.settled = stars;
      if (part !== 'diary' && part !== 'reviews') continue;

      const daySaid = cell('day').trim();
      const day = readDay(daySaid, today);
      if (daySaid && !day) library.unread++;
      const on = day ?? readDay(cell('date'), today) ?? '';
      if (stars && (!draft.rated || on >= draft.rated.on)) draft.rated = { on, stars };
      for (const tag of readTags(cell('tags'))) if (!film.tags?.includes(tag)) (film.tags ??= []).push(tag);
      if (part === 'diary') {
        if (day) film.days.push(day);
        continue;
      }
      // A review of something not in the diary file still says when it was watched.
      if (day && !leavesByPart.has('diary')) film.days.push(day);
      const html = cell('review');
      if (!html.trim()) continue;
      if (draft.reviewed) library.olderReviews++;
      if (!draft.reviewed || on >= draft.reviewed.on) draft.reviewed = { on, html };
    }
  }

  let at = 0;
  for (const { film, settled, rated, reviewed } of drafts.values()) {
    if (++at % 200 === 0) yield;
    film.days.sort();
    const stars = settled ?? rated?.stars;
    if (stars) film.stars = stars;
    if (reviewed) {
      const { text, cut } = readReview(reviewed.html);
      if (text) film.review = text;
      if (cut) library.shortened++;
    }
    library.films.push(film);
  }
  return library;
}

const WORDS: Partial<Record<ReadProblem, ProblemWords>> = {
  'not-letterboxd': {
    title: 'That did not come from Letterboxd',
    advice: 'Choose the zip Letterboxd gave you, just as it arrived. Or, if it has been opened into a folder, the files inside: watched, diary, ratings, reviews and watchlist.',
  },
  'too-big': {
    title: 'That file is too big',
    advice: '5 MB is the most that can be read here. Open the zip and choose only the files inside called watched, diary, ratings, reviews and watchlist.',
  },
  empty: { title: 'There is nothing in it', advice: 'Ask Letterboxd for a fresh export and choose that one.' },
};
const DAMAGED: ProblemWords = {
  title: 'That file is damaged, or only part of it arrived',
  advice: 'Download the export from Letterboxd again and choose the new one.',
};

/** What to do about a file that could not be read, in this page's words. */
export const exportProblem = (problem: ReadProblem): ProblemWords => WORDS[problem] ?? DAMAGED;
