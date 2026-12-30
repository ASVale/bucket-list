/**
 * Reads the public feed of a member's diary (RSS). What it looks like was seen
 * in a real one: README.md. Text only: nothing in it is run, fetched or shown
 * as anything but words, and one with a document type is refused.
 */
import { XmlReader } from '../import/xml';
import type { CalendarDate } from '../types';

import {
  filmKey, printOf, readDay, readFilmLink, readReview, readStars, readTitle, readYear, type Film,
} from './film';

export const FEED_LIMITS = {
  /** A real one of twenty things was 24 kB. */
  bytes: 2 * 1024 * 1024,
  /** Letterboxd is said to give the last fifty of the diary, and lists besides. */
  items: 300,
  /** Letters of one thing in it. */
  text: 60_000,
} as const;

/** One evening in the diary. */
export interface DiaryLine {
  /** Changes when the line does, so that a rating altered later is noticed. */
  print: string;
  film: Film;
}

/** Thrown when it is not a diary feed as we know it. */
export class FeedChanged extends Error {
  constructor() {
    super('changed');
    this.name = 'FeedChanged';
  }
}

const WANTED = new Set(['guid', 'link', 'description', 'filmTitle', 'filmYear', 'watchedDate', 'memberRating']);

/** "…/somebody/film/heat-1995/1/" is a page of theirs; the film's own is in the middle of it. */
const filmPage = (link: string) => {
  const found = /^https:\/\/letterboxd\.com\/[^/]+\/film\/([a-z0-9-]{1,200})\//i.exec(link.trim());
  return found ? readFilmLink(`https://letterboxd.com/film/${found[1]}/`) : undefined;
};

/** Newest first, as they come. Lists, which are in the feed too, are passed over. */
export function parseFeed(xml: string, today: CalendarDate): DiaryLine[] {
  if (xml.length > FEED_LIMITS.bytes) throw new FeedChanged();
  try {
    return read(xml, today);
  } catch {
    throw new FeedChanged();
  }
}

function read(xml: string, today: CalendarDate): DiaryLine[] {
  const reader = new XmlReader(xml);
  const lines: DiaryLine[] = [];
  let feed = false;
  let items = 0;
  let known = 0;
  for (let kind = reader.next(); kind !== 'end'; kind = reader.next()) {
    if (kind !== 'open') continue;
    if (reader.name === 'rss') feed = true;
    if (reader.name !== 'item' || reader.empty) continue;
    if (++items > FEED_LIMITS.items) break;
    const said = readItem(reader);
    const guid = said.get('guid') ?? '';
    const title = readTitle(said.get('filmTitle') ?? '');
    if (!title) {
      if (/list/i.test(guid)) known++;
      continue;
    }
    known++;
    const on = readDay(said.get('watchedDate') ?? '', today);
    const year = readYear(said.get('filmYear') ?? '');
    const stars = readStars(said.get('memberRating') ?? '');
    const link = filmPage(said.get('link') ?? '');
    // Without a review the description only says when it was watched.
    const review = /review/i.test(guid) ? readReview(withoutPoster(said.get('description') ?? '')).text : '';
    lines.push({
      print: printOf([guid || title, year, on, stars, review].join('|')),
      film: {
        title, seen: true, days: on ? [on] : [],
        ...(year && { year }), ...(stars && { stars }), ...(link && { link }), ...(review && { review }),
      },
    });
  }
  // Something else entirely, or the same with its names changed.
  if (!feed || (items > 0 && known === 0)) throw new FeedChanged();
  return lines;
}

/** The first paragraph is the poster. A warning about spoilers may follow it. */
const withoutPoster = (html: string) =>
  html.replace(/^\s*<p>\s*<img[^<>]*>\s*<\/p>/i, '').replace(/^\s*<p>\s*(?:<em>)?This review may contain spoilers\.?(?:<\/em>)?\s*<\/p>/i, '');

/** The parts of one item that are wanted, by name. The reader is on its opening tag. */
function readItem(reader: XmlReader): Map<string, string> {
  const said = new Map<string, string>();
  let inside = '';
  for (let kind = reader.next(); kind !== 'end'; kind = reader.next()) {
    if (kind === 'close' && reader.name === 'item') return said;
    if (kind === 'open') inside = !reader.empty && WANTED.has(reader.name) ? reader.name : '';
    else if (kind === 'close') inside = '';
    else if (inside) said.set(inside, ((said.get(inside) ?? '') + reader.text()).slice(0, FEED_LIMITS.text));
  }
  // It ended half way through one.
  throw new FeedChanged();
}

/** Several evenings with one film make one film. The lines are newest first, so the first to speak is the latest. */
export function filmsFrom(lines: readonly DiaryLine[]): Film[] {
  const films = new Map<string, Film>();
  const latest = [...lines].sort((a, b) => (b.film.days[0] ?? '').localeCompare(a.film.days[0] ?? ''));
  for (const { film } of latest) {
    const known = films.get(filmKey(film));
    if (!known) films.set(filmKey(film), { ...film, days: [...film.days] });
    else {
      known.days = [...film.days, ...known.days].sort();
      known.stars ??= film.stars;
      known.review ??= film.review;
      known.link ??= film.link;
    }
  }
  return [...films.values()];
}
