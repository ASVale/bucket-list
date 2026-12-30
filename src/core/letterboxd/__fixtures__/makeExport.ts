/**
 * Exports and feeds made up for the tests, in the shape README.md describes. No
 * real member's data is in here, and none may be put in.
 */
import { strToU8, zipSync } from 'fflate';

export type Line = readonly (string | number)[];

export const HEADS = {
  watched: ['Date', 'Name', 'Year', 'Letterboxd URI'],
  watchlist: ['Date', 'Name', 'Year', 'Letterboxd URI'],
  ratings: ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating'],
  diary: ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Tags', 'Watched Date'],
  reviews: ['Date', 'Name', 'Year', 'Letterboxd URI', 'Rating', 'Rewatch', 'Review', 'Tags', 'Watched Date'],
} as const;

const cell = (value: string | number) =>
  /[",\r\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value);
export const csv = (lines: readonly Line[]) => lines.map((line) => line.map(cell).join(',')).join('\r\n') + '\r\n';
export const bytes = strToU8;

export type MadeExport = Partial<Record<keyof typeof HEADS, readonly Line[]>> & { extra?: Record<string, string>; folder?: string };

export function exportZip({ extra = {}, folder = '', ...parts }: MadeExport): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const [name, text] of Object.entries(extra)) files[folder + name] = strToU8(text);
  for (const [part, lines] of Object.entries(parts)) {
    files[`${folder}${part}.csv`] = strToU8(csv([HEADS[part as keyof typeof HEADS], ...(lines as Line[])]));
  }
  return zipSync(files);
}

export interface MadeEntry {
  title: string;
  year?: number;
  on?: string;
  stars?: string;
  review?: string;
  rewatch?: boolean;
  id?: number;
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

const LIST_ITEM =
  '<item><title>Ten for a wet Sunday</title><link>https://letterboxd.com/madeup/list/ten-for-a-wet-sunday/</link>' +
  '<guid isPermaLink="false">letterboxd-list-1</guid><pubDate>Tue, 1 Dec 2026 10:00:00 +1300</pubDate>' +
  '<description><![CDATA[ <ol> <li><a href="https://letterboxd.com/film/heat-1995/">Heat</a></li> </ol> ]]></description><dc:creator>Made Up</dc:creator></item>';

export const feedXml = (entries: readonly MadeEntry[], { lists = 1 } = {}) =>
  "<?xml version='1.0' encoding='utf-8'?>\n" +
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
  'xmlns:letterboxd="https://letterboxd.com" xmlns:tmdb="https://themoviedb.org"><channel>' +
  '<title>Letterboxd - Made Up</title><link>https://letterboxd.com/madeup/</link><description>Letterboxd - Made Up</description>' +
  '<atom:link rel="self" href="https://letterboxd.com/madeup/rss/" type="application/rss+xml"/>' +
  entries.map(({ title, year, on, stars, review, rewatch, id = 1 }) =>
    `<item><title>${escape(title)}${year ? `, ${year}` : ''}</title>` +
    `<link>https://letterboxd.com/madeup/film/${slug(title)}/${rewatch ? '1/' : ''}</link>` +
    `<guid isPermaLink="false">letterboxd-${review ? 'review' : 'watch'}-${id}</guid><pubDate>Mon, 28 Dec 2026 09:00:00 +1300</pubDate>` +
    (on ? `<letterboxd:watchedDate>${on}</letterboxd:watchedDate>` : '') +
    `<letterboxd:rewatch>${rewatch ? 'Yes' : 'No'}</letterboxd:rewatch><letterboxd:filmTitle>${escape(title)}</letterboxd:filmTitle>` +
    (year ? `<letterboxd:filmYear>${year}</letterboxd:filmYear>` : '') +
    (stars ? `<letterboxd:memberRating>${stars}</letterboxd:memberRating>` : '') +
    '<letterboxd:memberLike>No</letterboxd:memberLike><tmdb:movieId>1</tmdb:movieId>' +
    `<description><![CDATA[ <p><img src="https://a.example/poster.jpg"/></p> ${review ? `<p>${review}</p>` : '<p>Watched on Sunday December 27, 2026.</p>'} ]]></description>` +
    '<dc:creator>Made Up</dc:creator></item>').join('') +
  LIST_ITEM.repeat(lists) + '</channel></rss>';
