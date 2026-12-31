/**
 * Films, when the build was given `EXPO_PUBLIC_TMDB_KEY`. Free for
 * non-commercial use with its credit line; nothing is kept over six months.
 * The key is in the built app for anyone to read, as TMDB's v3 keys usually are.
 */
import { factsOf, listOf, readArt, recordOf, smallText, titleText, tmdbArt, whole, yearIn } from './clean';
import { getJson } from './net';
import type { Details, Match } from './types';

export function tmdbKey(): string | null {
  // Expo puts the value in place of these words, so they stay written out.
  const key = process.env.EXPO_PUBLIC_TMDB_KEY ?? '';
  return /^[a-f0-9]{32}$/i.test(key) ? key : null;
}

function matchOf(value: unknown): Match | null {
  const film = recordOf(value);
  const id = whole(film.id, 1, 999_999_999);
  const title = titleText(film.title);
  if (!id || !title) return null;
  const art = tmdbArt(String(id), film.poster_path);
  return {
    topic: 'film',
    title,
    facts: factsOf({ year: yearIn(film.release_date), minutes: whole(film.runtime, 1, 900), art }),
    artwork: readArt(art),
    ref: { source: 'tmdb', id: String(id) },
  };
}

export async function search(text: string, key: string, signal?: AbortSignal): Promise<Match[]> {
  const found = await getJson(
    `https://api.themoviedb.org/3/search/movie?api_key=${key}&include_adult=false&query=${encodeURIComponent(text)}`,
    signal,
  );
  return listOf(recordOf(found).results).flatMap((one) => matchOf(one) ?? []);
}

export async function details(match: Match, key: string, signal?: AbortSignal): Promise<Details> {
  if (!/^\d+$/.test(match.ref.id)) return match;
  const found = await getJson(
    `https://api.themoviedb.org/3/movie/${match.ref.id}?api_key=${key}&append_to_response=credits`,
    signal,
  );
  const full = matchOf(found);
  if (!full) return match;
  const directors = listOf(recordOf(recordOf(found).credits).crew)
    .map(recordOf)
    .filter((one) => one.job === 'Director')
    .map((one) => smallText(one.name))
    .filter(Boolean)
    .slice(0, 2);
  return directors.length ? { ...full, subtitle: directors.join(' & '), by: directors } as Match : full;
}
