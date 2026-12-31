/**
 * Films without a key: the article from English Wikipedia (name, year, director
 * in its short description, and its poster), and the running time and director
 * from Wikidata once one is chosen.
 */
import { factsOf, listOf, readArt, recordOf, smallText, titleText, whole, wikipediaArt, yearIn, yearOf } from './clean';
import { getJson } from './net';
import { bare, plain } from './match';
import type { Details, Match } from './types';

const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&origin=*';
const WIKIDATA = 'https://www.wikidata.org/w/api.php?format=json&origin=*';

/** "2021 film by Denis Villeneuve", and not its soundtrack, sequel list or series. */
const A_FILM = /^(?:(\d{4})\s)?(?:[\w’'-]+[\s-]){0,6}?(?:film|movie|documentary)(?:\s+(?:directed\s+)?by\s+(.+?))?(?:\s*\(.*\))?$/i;

/** Only a poster: a file that says it is one, or the article's own upright picture (kept on Wikipedia itself). */
function poster(page: string, thumbnail: Record<string, unknown>): string | undefined {
  const { source, width, height } = thumbnail;
  if (typeof source !== 'string' || typeof width !== 'number' || typeof height !== 'number') return undefined;
  // A file that calls itself a poster may be a wide one.
  const its = /poster/i.test(source.split('?')[0]) || (source.includes('/wikipedia/en/') && height >= width * 1.2);
  return its ? wikipediaArt(page, source) : undefined;
}

// Quotes and the search's own signs would change what is asked.
const wordsIn = (text: string) => text.replace(/["*?:~\\!()[\]{}|/-]/g, ' ').split(/\s+/).filter(Boolean);

export async function search(text: string, signal?: AbortSignal): Promise<Match[]> {
  const words = wordsIn(text).join(' ');
  if (!words) return [];
  return films(`${words} film`, signal);
}

/**
 * For a name half typed: films only, the most read first, so that "dun" finds
 * Dune. The words already finished are looked for in the title, and the one
 * being written must begin a word of it. One word alone is asked for as a
 * beginning. (A short beginning after other words is not reliably matched by
 * Wikipedia, so it is checked here.) The plain search is asked only when this
 * finds nothing.
 */
export async function typed(text: string, signal?: AbortSignal): Promise<Match[]> {
  const words = wordsIn(text);
  if (!words.length) return [];
  const last = plain(words[words.length - 1]);
  const whole = words.slice(0, -1);
  const asked = whole.length ? whole.map((word) => `intitle:${word}`).join(' ') : `intitle:${words[0]}*`;
  const begins = (match: Match, start: string) => plain(match.title).split(' ').some((word) => word.startsWith(start));
  const found = await films(`${asked} hastemplate:"Infobox film"`, signal, '&gsrqiprofile=popular_inclinks_pv', 30);
  const near = found.filter((match) => !whole.length || begins(match, last));
  if (near.length) return near;
  // Anything it offers must have something of what was written in its name.
  const starts = words.map(plain).filter((word) => word.length >= 3);
  return (await search(text, signal)).filter((match) => starts.some((start) => begins(match, start)));
}

async function films(asked: string, signal?: AbortSignal, order = '', most = 12): Promise<Match[]> {
  const found = await getJson(
    `${WIKIPEDIA}&action=query&generator=search&gsrlimit=${most}${order}&gsrsearch=${encodeURIComponent(asked)}` +
      `&prop=pageimages%7Cdescription%7Cpageprops&ppprop=wikibase_item&piprop=thumbnail&pithumbsize=330&pilicense=any&pilimit=${most}`,
    signal,
  );
  return listOf(recordOf(recordOf(found).query).pages)
    .map(recordOf)
    .sort((a, b) => Number(a.index) - Number(b.index))
    .flatMap((page) => {
      const id = whole(page.pageid, 1, 9_999_999_999);
      const film = A_FILM.exec(smallText(page.description));
      const title = titleText(bare(typeof page.title === 'string' ? page.title : ''));
      if (!id || !film || !title) return [];
      const art = poster(String(id), recordOf(page.thumbnail));
      const inName = /\((\d{4})[^)]*film\)$/.exec(String(page.title))?.[1];
      const match: Match = {
        topic: 'film',
        title,
        facts: factsOf({ year: yearOf(Number(film[1] ?? inName)), art }),
        artwork: readArt(art),
        ref: { source: 'wikipedia', id: String(id) },
      };
      const director = smallText(film[2]);
      if (director) {
        match.subtitle = director;
        match.by = [director];
      }
      const entry = recordOf(page.pageprops).wikibase_item;
      if (typeof entry === 'string' && /^Q\d{1,10}$/.test(entry)) match.wikidata = entry;
      return [match];
    });
}

const claims = (all: Record<string, unknown>, property: string) =>
  listOf(all[property])
    .map(recordOf)
    .filter((claim) => claim.rank !== 'deprecated')
    .sort((a, b) => Number(b.rank === 'preferred') - Number(a.rank === 'preferred'))
    .map((claim) => ({ rank: claim.rank, value: recordOf(recordOf(claim.mainsnak).datavalue).value }));

export async function details(match: Match, signal?: AbortSignal): Promise<Details> {
  const id = match.wikidata;
  if (!id) return match;
  const found = await getJson(`${WIKIDATA}&action=wbgetentities&props=claims&ids=${id}`, signal);
  const all = recordOf(recordOf(recordOf(recordOf(found).entities)[id]).claims);
  const facts = { ...match.facts };
  // Running times differ by cut: the preferred one, else the first in minutes.
  const minutes = claims(all, 'P2047')
    .map(({ value }) => recordOf(value))
    .filter((time) => String(time.unit).endsWith('/Q7727'))
    .map((time) => whole(Number(time.amount), 1, 900))
    .find((time) => time !== undefined);
  if (minutes) facts.minutes = minutes;
  if (facts.year === undefined) {
    const years = claims(all, 'P577').flatMap(({ value }) => yearIn(recordOf(value).time) ?? []);
    if (years.length) facts.year = Math.min(...years);
  }
  const people = claims(all, 'P57')
    .map(({ value }) => recordOf(value).id)
    .filter((one): one is string => typeof one === 'string' && /^Q\d{1,10}$/.test(one))
    .slice(0, 2);
  let names: string[] = [];
  if (people.length) {
    const labels = recordOf(recordOf(await getJson(
      `${WIKIDATA}&action=wbgetentities&props=labels&languages=en%7Cmul&ids=${people.join('%7C')}`, signal,
    )).entities);
    names = people
      .map((person) => {
        const label = recordOf(recordOf(labels[person]).labels);
        return smallText(recordOf(label.en ?? label.mul).value);
      })
      .filter(Boolean);
  }
  return names.length ? ({ ...match, facts, subtitle: names.join(' & '), by: names } as Match) : { ...match, facts };
}
