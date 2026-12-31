/**
 * Searching and matching, with nothing of the device in it, so that the script
 * that works links out ahead uses the same rules as the app.
 */
import { bare, candidates, plain, theOne } from './match';
import * as openLibrary from './openLibrary';
import * as tmdb from './tmdb';
import * as tvmaze from './tvmaze';
import type { Details, Known, LookupTopic, Match } from './types';
import * as wikipedia from './wikipedia';

export const MOST_MATCHES = 6;

/** The very title first, then those that begin as typed, those with a cover ahead. */
function nearest(matches: Match[], text: string): Match[] {
  const typed = plain(text);
  const rank = (one: Match) => {
    const title = plain(one.title);
    return (title === typed ? 0 : title.startsWith(typed) ? 2 : 4) + (one.artwork ? 0 : 1);
  };
  return [...matches].sort((a, b) => rank(a) - rank(b));
}

/** Open Library takes "middlem" for a whole word, so a half-typed one is asked for again as a beginning. */
async function typedBook(text: string, signal?: AbortSignal) {
  const found = await openLibrary.search(text, signal);
  const typed = plain(text);
  if (found.some((one) => plain(one.title).startsWith(typed))) return nearest(found, text);
  return nearest([...(await openLibrary.search(`${text}*`, signal)), ...found], text);
}

export async function search(topic: LookupTopic, text: string, signal?: AbortSignal): Promise<Match[]> {
  const key = tmdb.tmdbKey();
  const found =
    topic === 'series' ? await tvmaze.search(text, signal)
    : topic === 'book' ? await typedBook(text, signal)
    : key ? await tmdb.search(text, key, signal)
    : nearest(await wikipedia.typed(text, signal), text);
  const seen = new Set<string>();
  return found
    .filter((one) => {
      // Open Library lists some books several times over.
      const same = one.topic === 'book' ? `${one.title}|${one.subtitle}`.toLowerCase() : one.ref.id;
      return !seen.has(same) && Boolean(seen.add(same));
    })
    .slice(0, MOST_MATCHES);
}

export async function complete(match: Match, signal?: AbortSignal): Promise<Details> {
  const { source } = match.ref;
  if (source === 'tvmaze') return tvmaze.details(match, signal);
  if (source === 'wikipedia') return wikipedia.details(match, signal);
  const key = tmdb.tmdbKey();
  return source === 'tmdb' && key ? tmdb.details(match, key, signal) : match;
}

/** The one thing meant, or null. */
export async function confident(topic: LookupTopic, title: string, known: Known, signal?: AbortSignal): Promise<Match | null> {
  const key = tmdb.tmdbKey();
  const found =
    topic === 'series' ? await tvmaze.search(bare(title), signal)
    : topic === 'book' ? await openLibrary.search(title, signal, true)
    : key ? await tmdb.search(title, key, signal)
    : await wikipedia.search(title, signal);
  let close = candidates(found, title, known);
  // Where only the director can tell them apart, ask who directed each.
  if (topic === 'film' && known.by && known.year === undefined) {
    const full = await Promise.all(close.slice(0, 3).map((one) => complete(one, signal) as Promise<Match>));
    close = candidates(full, title, known);
  }
  return theOne(close, known);
}
