/** Books: openlibrary.org, about one request a second. */
import { factsOf, listOf, openLibraryArt, readArt, recordOf, smallText, titleText, whole, yearOf } from './clean';
import { getJson } from './net';
import type { Match } from './types';

const FIELDS = 'key,title,author_name,author_alternative_name,first_publish_year,publish_year,cover_i,number_of_pages_median,edition_count';

/**
 * The first year of publication, without the strays: one edition dated 1800
 * made Middlemarch (1871) seventy years early. A year nothing else is near is
 * dropped; with nothing to check it against, a year is left out.
 */
export function firstYear(first: unknown, all: unknown): number | undefined {
  const years = [...new Set(listOf(all).map(yearOf).filter((year) => year !== undefined))].sort((a, b) => a - b);
  if (years.length === 0) return yearOf(first);
  let at = 0;
  while (at < years.length - 1 && years[at + 1] - years[at] > 10) at += 1;
  return years.length - at >= 2 || years.length === 1 ? years[at] : undefined;
}

export async function search(text: string, signal?: AbortSignal, asTitle = false): Promise<Match[]> {
  // Only the title is ever sent: an author is compared on the device.
  const asked = `${asTitle ? 'title' : 'q'}=${encodeURIComponent(text)}`;
  const found = await getJson(`https://openlibrary.org/search.json?${asked}&limit=12&fields=${FIELDS}`, signal);
  return listOf(recordOf(found).docs).flatMap((one) => {
    const doc = recordOf(one);
    const id = typeof doc.key === 'string' ? /^\/works\/(OL\d{1,10}W)$/.exec(doc.key)?.[1] : undefined;
    const title = titleText(doc.title);
    if (!id || !title) return [];
    const names = listOf(doc.author_name).map(smallText).filter(Boolean);
    const art = openLibraryArt(id, doc.cover_i);
    const match: Match = {
      topic: 'book',
      title,
      facts: factsOf({
        year: firstYear(doc.first_publish_year, doc.publish_year),
        pages: whole(doc.number_of_pages_median, 10, 4000),
        art,
      }),
      artwork: readArt(art),
      ref: { source: 'openlibrary', id },
      editions: whole(doc.edition_count, 0, 100_000),
    };
    if (names.length) {
      match.subtitle = names[0];
      match.by = [...names, ...listOf(doc.author_alternative_name).map(smallText).filter(Boolean).slice(0, 30)];
    }
    return [match];
  });
}
