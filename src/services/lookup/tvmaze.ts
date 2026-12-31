/** TV series: api.tvmaze.com. No key; CC BY-SA, credited with a link. */
import { factsOf, isRecord, listOf, readArt, recordOf, titleText, tvmazeArt, whole, yearIn } from './clean';
import { getJson } from './net';
import type { Details, Match } from './types';

export async function search(text: string, signal?: AbortSignal): Promise<Match[]> {
  const found = await getJson(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(text)}`, signal);
  return listOf(found).flatMap((one) => {
    const show = recordOf(recordOf(one).show);
    const id = whole(show.id, 1, 999_999_999);
    const title = titleText(show.name);
    if (!id || !title) return [];
    const art = tvmazeArt(String(id), recordOf(show.image).medium);
    return [{
      topic: 'series' as const,
      title,
      facts: factsOf({
        year: yearIn(show.premiered),
        minutes: whole(show.averageRuntime ?? show.runtime, 1, 600),
        art,
      }),
      artwork: readArt(art),
      ref: { source: 'tvmaze' as const, id: String(id) },
    }];
  });
}

/** Adds how many series have begun. */
export async function details(match: Match, signal?: AbortSignal): Promise<Details> {
  if (!/^\d+$/.test(match.ref.id)) return match;
  const found = await getJson(`https://api.tvmaze.com/shows/${match.ref.id}/seasons`, signal);
  const now = new Date().toISOString().slice(0, 10);
  const begun = listOf(found).filter((one) => isRecord(one) && typeof one.premiereDate === 'string' && one.premiereDate <= now);
  const seasons = whole(begun.length, 1, 99);
  return seasons ? { ...match, facts: { ...match.facts, seasons } } : match;
}
