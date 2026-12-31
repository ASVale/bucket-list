import { flags } from '@/config/flags';
import { hasLink } from '@/core/social/filter';

import { isPictureAddress, readArt, tmdbArt, wikipediaArt } from '../clean';
import { pickClub } from '../clubs';
import * as engine from '../engine';
import { artworkFor, forgetLookups, lookupTopicOf, matchOne, suggest, useLookupSetting } from '../index';
import { samePeople, sameTitle } from '../match';
import { forgetHosts, isResting, setManners } from '../net';
import { firstYear } from '../openLibrary';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const asked: string[] = [];
/** Answers by a part of the address; anything else is a 404. No network. */
function answers(by: Record<string, unknown>, status = 200) {
  globalThis.fetch = jest.fn(async (address: unknown) => {
    asked.push(String(address));
    const found = Object.entries(by).find(([part]) => String(address).includes(part));
    return {
      ok: status === 200 && Boolean(found),
      status,
      headers: { get: () => null },
      text: async () => JSON.stringify(found?.[1] ?? {}),
    };
  }) as unknown as typeof fetch;
}

const SHOWS = [
  { show: { id: 82, name: 'Game of Thrones', premiered: '2011-04-17', averageRuntime: 61, image: { medium: 'https://static.tvmaze.com/uploads/images/medium_portrait/498/1245274.jpg' } } },
  { show: { id: 'x', name: 'Broken' } },
  { show: { id: 5, name: 'Elsewhere', image: { medium: 'https://evil.example/a.jpg' } } },
];
const BOOKS = {
  docs: [
    { key: '/works/OL1W', title: 'Middlemarch', author_name: ['George Eliot'], first_publish_year: 1800, publish_year: [1874, 1800, 1871, 1872], cover_i: 12, number_of_pages_median: 880, edition_count: 900 },
    { key: '/works/OL2W', title: 'Middlemarch', author_name: ['A Student'], cover_i: 13, edition_count: 2 },
  ],
};
const page = (id: number, title: string, description: string, file: string, width = 250, height = 370) => ({
  pageid: id, index: id, title, description, pageprops: { wikibase_item: `Q${id}` },
  thumbnail: { source: `https://upload.wikimedia.org/wikipedia/en/8/8e/${file}`, width, height },
});
const FILMS = {
  query: {
    pages: [
      page(1, 'Dune (2021 film)', '2021 film by Denis Villeneuve', 'Dune_poster.jpg'),
      page(2, 'Dune (1984 film)', '1984 film by David Lynch', 'Dune_1984.jpg'),
      page(3, 'Dune (soundtrack)', '2021 soundtrack album by Hans Zimmer', 'Dune_album.jpg'),
    ],
  },
};
const WIKIDATA = {
  'props=claims': { entities: { Q1: { claims: {
    P2047: [{ rank: 'normal', mainsnak: { datavalue: { value: { amount: '+155', unit: 'http://www.wikidata.org/entity/Q7727' } } } }],
    P57: [{ rank: 'normal', mainsnak: { datavalue: { value: { id: 'Q9' } } } }],
  } } } },
  'props=labels': { entities: { Q9: { labels: { en: { value: 'Denis Villeneuve' } } } } },
};

const list = (noun: string) => ({ title: 'Mine', formId: 'plain' as const, wording: { noun, done: 'done', todo: 'to do' } });

beforeAll(() => setManners({ spacing: {} }));
beforeEach(async () => {
  asked.length = 0;
  forgetHosts();
  await forgetLookups();
  useLookupSetting.setState({ on: true, hydrated: true });
});

test('series: picture from the expected host only, kept as a code with no link in it', async () => {
  answers({ 'search/shows': SHOWS });
  const [first, odd] = await engine.search('series', 'game of');
  expect(first).toMatchObject({ title: 'Game of Thrones', facts: { year: 2011, minutes: 61, art: 'tvmaze:82:498/1245274~jpg' } });
  expect(first.artwork?.url).toBe('https://static.tvmaze.com/uploads/images/medium_portrait/498/1245274.jpg');
  expect(odd.artwork).toBeUndefined();
  expect(hasLink(String(first.facts.art))).toBe(false);
});

test('books: a stray early year is dropped, and the namesake is not chosen', async () => {
  expect(firstYear(1800, [1800, 1871, 1872])).toBe(1871);
  expect(firstYear(1813, [1813, 1817])).toBe(1813);
  expect(firstYear(1800, [1800, 1871])).toBeUndefined();
  answers({ 'search.json': BOOKS });
  const found = await matchOne('book', 'Middlemarch', { by: 'George Eliot' });
  expect(found).toMatchObject({ subtitle: 'George Eliot', facts: { year: 1871, pages: 880, art: 'ol:OL1W:12' } });
  expect(await matchOne('book', 'Middlemarch', { by: 'Jane Austen' })).toBeNull();
});

test('films: two of a name need a year or director; details come from Wikidata', async () => {
  answers({ 'generator=search': FILMS, ...WIKIDATA });
  expect(await matchOne('film', 'Dune')).toBeNull();
  const found = await matchOne('film', 'Dune', { year: 2021, by: 'Villeneuve' });
  expect(found).toMatchObject({ title: 'Dune', subtitle: 'Denis Villeneuve', facts: { year: 2021, minutes: 155 } });
  expect(found?.artwork?.url).toBe('https://upload.wikimedia.org/wikipedia/en/8/8e/Dune_poster.jpg');
  expect(await matchOne('film', 'Dune', { year: 2021, by: 'Lynch' })).toBeNull();
  expect(asked.every((address) => address.startsWith('https://') && !address.includes('Mine'))).toBe(true);
});

test('nothing is asked with the switch or the flag off, or for other lists', async () => {
  answers({ 'search/shows': SHOWS });
  useLookupSetting.setState({ on: false });
  expect(await suggest('series', 'thrones')).toEqual([]);
  expect(lookupTopicOf(list('film'))).toBeNull();
  useLookupSetting.setState({ on: true });
  expect(lookupTopicOf(list('film'))).toBe('film');
  expect(lookupTopicOf(list('pub'))).toBeNull();
  const real = flags.realArtwork;
  (flags as { realArtwork: boolean }).realArtwork = false;
  expect(await suggest('series', 'thrones')).toEqual([]);
  expect(artworkFor(list('series'), { id: 'x', title: 'x', facts: { art: 'ol:OL1W:12' } })).toBeUndefined();
  (flags as { realArtwork: boolean }).realArtwork = real;
  expect(asked).toEqual([]);
});

test('a newer call gives up the older one, and answers are remembered', async () => {
  answers({ 'search/shows': SHOWS });
  const [old, now] = await Promise.all([suggest('series', 'gam'), suggest('series', 'game')]);
  expect(old).toEqual([]);
  expect(now).toHaveLength(2);
  expect(await suggest('series', 'game')).toHaveLength(2);
  expect(asked).toHaveLength(1);
});

test('a 429 rests the host, and offline is quiet', async () => {
  answers({}, 429);
  expect(await engine.search('series', 'abc')).toEqual([]);
  expect(isResting('api.tvmaze.com')).toBe(true);
  await engine.search('series', 'abcd');
  expect(asked).toHaveLength(1);
  forgetHosts();
  globalThis.fetch = jest.fn(async () => { throw new Error('offline'); }) as unknown as typeof fetch;
  expect(await engine.search('book', 'abc')).toEqual([]);
});

test('codes make addresses on known hosts only', () => {
  expect(readArt('tvmaze:1:../../evil')).toBeUndefined();
  expect(readArt('https://evil.example/a.jpg')).toBeUndefined();
  expect(isPictureAddress('https://upload.wikimedia.org.evil.example/a.jpg')).toBe(false);
  const thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/Poster.jpg/330px-Poster.jpg';
  expect(readArt(wikipediaArt('7', thumb))?.url).toBe(thumb);
  const code = tmdbArt('1', '/abc.jpg')!;
  expect(readArt(code)?.credit).toContain('not endorsed');
  expect(readArt(code.replace(/@\d+$/, '@19000'))).toBeUndefined();
});

test('titles and names', () => {
  expect(sameTitle('The Office (UK)', 'The Office')).toBe(true);
  expect(sameTitle('Frankenstein', 'Frankenstein; or, The Modern Prometheus', true)).toBe(true);
  expect(sameTitle('Alien', 'Aliens')).toBe(false);
  expect(samePeople('Kwan & Scheinert', ['Daniel Kwan', 'Daniel Scheinert'])).toBe(true);
  expect(samePeople('Emily Brontë', ['Charlotte Brontë'])).toBe(false);
});

test('a badge is taken only from the one English or Welsh football club of that name', () => {
  const club = { idTeam: '133604', strTeam: 'Arsenal', strSport: 'Soccer', strCountry: 'England', strBadge: 'https://r2.thesportsdb.com/images/a.png' };
  const elsewhere = { ...club, strCountry: 'Argentina' };
  expect(pickClub({ teams: [elsewhere, club] }, 'Arsenal')?.url).toBe(club.strBadge);
  expect(pickClub({ teams: [elsewhere] }, 'Arsenal')).toBeNull();
});

describe('what is looked up, and what is sent', () => {
  const of = (title: string, noun = 'thing', formId = 'plain') =>
    lookupTopicOf({ title, formId, wording: { noun, done: 'done', todo: 'to do' } } as never);

  test('only lists that are plainly films, series or books', () => {
    expect(of('Things to do in Reading')).toBeNull();
    expect(of('A series of hospital appointments')).toBeNull();
    expect(of('World Series games', 'game')).toBeNull();
    expect(of('World Series games')).toBeNull();
    expect(of('Film developing kit')).toBeNull();
    expect(of('Reading list')).toBeNull();
    expect(of('Reading list', 'book')).toBe('book');
    expect(of('Reading list', 'thing', 'bedside-books')).toBe('book');
    expect(of('TV series to watch')).toBe('series');
    expect(of('Films with Rachel', 'film')).toBe('film');
    expect(of('Series to watch', 'series')).toBe('series');
  });

  test('a director, author or year on the list never leaves the device', async () => {
    answers({ 'search.json': BOOKS, 'action=query': FILMS });
    await matchOne('book', 'Middlemarch', { by: 'my secret note', year: 1871 });
    await matchOne('film', 'Dune', { by: 'another secret', year: 2021 });
    expect(asked.length).toBeGreaterThan(1);
    expect(decodeURIComponent(asked.join(' '))).not.toMatch(/secret|1871|2021|author=/);
  });

  test('a Retry-After given as a date rests the host', async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: false, status: 429, headers: { get: () => new Date(Date.now() + 300_000).toUTCString() } })) as never;
    await engine.search('series', 'game of');
    expect(isResting('api.tvmaze.com')).toBe(true);
    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 120_000);
    expect(isResting('api.tvmaze.com')).toBe(true);
    jest.restoreAllMocks();
  });

  test('switching off part way stops what would follow, and answers nothing', async () => {
    answers({ 'action=query': FILMS, ...WIKIDATA });
    const fetching = globalThis.fetch;
    globalThis.fetch = jest.fn(async (...args: Parameters<typeof fetch>) => {
      useLookupSetting.getState().setOn(false);
      return fetching(...args);
    }) as never;
    await expect(matchOne('film', 'Dune', { year: 2021 })).resolves.toBeNull();
    expect(asked).toHaveLength(1);
  });
});
