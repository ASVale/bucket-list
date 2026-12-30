/** A film as Letterboxd tells of it, whichever way it was told. */
import { isCalendarDate } from '../schedule/calendar';
import { cleanLine, foldForSearch, lengthOf, normaliseParagraphs, wordsOf } from '../social/text';
import type { CalendarDate } from '../types';

export interface Film {
  title: string;
  year?: number;
  /** The film's own page. Never a link to somebody's diary. */
  link?: string;
  /** Watched, or only wanted. */
  seen: boolean;
  /** Each day in the diary it was watched, earliest first. Empty when nobody wrote one down. */
  days: CalendarDate[];
  /** Out of five, in halves. */
  stars?: number;
  review?: string;
  tags?: string[];
}

export const FILM_LIMITS = { title: 120, note: 2000, tag: 30, tags: 12 } as const;

/** Said at the end of a review that was too long to keep whole. */
export const SHORTENED = '… (shortened)';

const ARTICLE = /^(?:the|an|a) (?=\S)/;

/**
 * What two spellings of one title have in common: no case, accents, punctuation
 * or leading article, and "&" is "and". A title that is all punctuation is
 * itself, or every one of them would be the same film.
 */
export function titleKey(title: string): string {
  const folded = foldForSearch(title);
  // "It's" and "Its" are one word; anything else that is not a letter or figure parts two.
  const words = wordsOf(folded.replace(/&/g, ' and ').replace(/['’‘`´]/g, '')).join(' ');
  return words.replace(ARTICLE, '') || folded.trim();
}

export const filmKey = ({ title, year }: Pick<Film, 'title' | 'year'>): string => `${titleKey(title)}|${year ?? ''}`;

export function readYear(text: string): number | undefined {
  const year = /^\d{4}$/.test(text.trim()) ? Number(text) : 0;
  return year >= 1870 && year <= 2100 ? year : undefined;
}

/** Half a star to five. Anything else is no rating at all. */
export function readStars(text: string): number | undefined {
  const stars = /^\d(?:\.\d{1,2})?$/.test(text.trim()) ? Number(text) : 0;
  return stars >= 0.5 && stars <= 5 && Number.isInteger(stars * 2) ? stars : undefined;
}

/** A day that has come. Letterboxd writes them 2026-12-29. */
export const readDay = (text: string, today: CalendarDate): CalendarDate | undefined => {
  const day = text.trim();
  return isCalendarDate(day) && day <= today ? day : undefined;
};

/** A film's page on Letterboxd, or nothing. No other address is ever kept. */
export function readFilmLink(text: string): string | undefined {
  const short = /^https?:\/\/boxd\.it\/([a-z0-9]{1,16})\/?$/i.exec(text.trim());
  if (short) return `https://boxd.it/${short[1]}`;
  const page = /^https?:\/\/(?:www\.)?letterboxd\.com\/film\/([a-z0-9-]{1,200})\/?$/i.exec(text.trim());
  return page ? `https://letterboxd.com/film/${page[1].toLowerCase()}/` : undefined;
}

const ENTITIES = new Map([
  ['lt', '<'], ['gt', '>'], ['amp', '&'], ['quot', '"'], ['apos', "'"], ['nbsp', ' '], ['hellip', '…'],
  ['ndash', '–'], ['mdash', '—'], ['lsquo', '‘'], ['rsquo', '’'], ['ldquo', '“'], ['rdquo', '”'],
]);

/** The words of a review without its tags. It is only ever shown as text; this is so that it reads well. */
export function plainText(html: string): string {
  return html
    .replace(/<br\s*\/?>|<\/(?:p|blockquote|li|div)>/gi, '\n')
    .replace(/<\/?(?:p|b|i|a|em|strong|blockquote|li|ul|ol|div|span|img|s|u)(?:\s[^<>]*)?\/?>/gi, '')
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{1,8});/gi, (whole, name: string) => {
      if (name[0] !== '#') return ENTITIES.get(name.toLowerCase()) ?? whole;
      const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

export function readReview(html: string): { text: string; cut: boolean } {
  const text = normaliseParagraphs(plainText(html));
  if (lengthOf(text) <= FILM_LIMITS.note) return { text, cut: false };
  const room = FILM_LIMITS.note - lengthOf(SHORTENED);
  return { text: [...text].slice(0, room).join('').trimEnd() + SHORTENED, cut: true };
}

export const readTitle = (text: string): string => cleanLine(text, FILM_LIMITS.title);

export function readTags(text: string): string[] {
  const tags = text.split(',').map((tag) => cleanLine(tag, FILM_LIMITS.tag)).filter(Boolean);
  return [...new Set(tags)].slice(0, FILM_LIMITS.tags);
}

/** A short stand-in for some words, to tell later whether they have changed. Not a secret. */
export function printOf(text: string): string {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193);
  return (hash >>> 0).toString(36);
}
