import { pluralOf } from '@/core/schedule/words';
import { INTERESTS } from '@/core/social/interests';
import { createTracker } from '@/core/tracker';
import type { Collection, FormId } from '@/core/types';
import { catalogue } from '@/forms/catalogue';

import { communityLists } from '..';

const fs = jest.requireActual<{
  readFileSync(path: string, encoding: 'utf8'): string;
  readdirSync(path: string): string[];
}>('fs');

/**
 * Typed here by hand, on purpose, so that the pipeline cannot quietly change
 * the size of a list. When a prize is awarded or a site is added, change
 * `expected` in scripts/seed/lists and the number here.
 */
const counts: Record<string, number> = {
  'un-member-states': 193,
  'capitals-of-europe': 45,
  'us-states': 50,
  'world-heritage-uk': 35,
  'world-heritage-italy': 62,
  'world-heritage-france': 56,
  'world-heritage-spain': 50,
  'world-heritage-japan': 27,
  'world-heritage-greece': 21,
  'seven-ancient-wonders': 7,
  'tube-stations': 272,
  'cathedrals-of-england': 42,
  'counties-of-ireland': 32,
  'olympic-host-cities': 23,
  munros: 282,
  wainwrights: 214,
  'us-national-parks': 64,
  'uk-national-parks': 15,
  'seven-summits': 7,
  'eight-thousanders': 14,
  'national-trails': 17,
  'best-picture-winners': 98,
  'palme-dor-winners': 79,
  'studio-ghibli-films': 22,
  'james-bond-films': 25,
  'pixar-films': 31,
  'booker-prize-winners': 61,
  'pulitzer-fiction-winners': 100,
  'hugo-best-novels': 75,
  'discworld-novels': 41,
  'poirot-novels': 33,
  'shakespeare-plays': 38,
  'chemical-elements': 118,
  'messier-objects': 110,
  constellations: 88,
  'f1-circuits-2026': 23,
  'marathon-majors': 8,
};

/**
 * Forms chosen for what they are and not for what they are of: specimens in
 * vials, spines on a shelf, an album with a numbered space for everything.
 */
const PICKED: Partial<Record<string, FormId>> = {
  'chemical-elements': 'water-vials',
  'messier-objects': 'sticker-album',
  constellations: 'sticker-album',
  'marathon-majors': 'scarf-rail',
  'shakespeare-plays': 'bedside-books',
  'tube-stations': 'departure-board',
};

/** Lists that are not of places, so have no coordinates. */
const NOT_PLACES = ['films', 'books', 'theatre'];
const placeless = ['national-trails', 'marathon-majors', 'chemical-elements', 'messier-objects', 'constellations'];

/**
 * The list's file, read directly: Jest cannot run the app's dynamic `import()`.
 * That each `load` points at the right file is checked at the end.
 */
const bodyOf = (id: string): Collection & { source: Record<string, string> } =>
  JSON.parse(fs.readFileSync(`src/data/community/${id}.json`, 'utf8'));

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

it('has the expected lists', () => {
  expect(Object.fromEntries(communityLists.map((list) => [list.id, list.itemCount]))).toEqual(counts);
});

describe.each(communityLists.map((list) => [list.id, list] as const))('%s', (id, list) => {
  it('has a complete index entry', () => {
    expect(id).toMatch(ID);
    expect(list.title.length).toBeGreaterThan(0);
    expect(list.title.length).toBeLessThanOrEqual(60);
    expect(list.description.length).toBeGreaterThan(0);
    expect(list.description.length).toBeLessThanOrEqual(160);
    expect(catalogue).toHaveProperty([list.formId]);
    expect(list.interests.length).toBeGreaterThan(0);
    expect(list.interests.filter((i) => !INTERESTS.some((known) => known.id === i))).toEqual([]);
    expect([list.wording.done, list.wording.todo, list.wording.noun].every(Boolean)).toBe(true);
  });

  // A list wears a dress drawn from its own topic, or one picked for it by hand:
  // no football crest on the US states. This is what stands for it on the shop's
  // shelf, so none is left in the plain one.
  it('wears a form that suits its topic', () => {
    expect(list.formId).not.toBe('plain');
    if (PICKED[id]) {
      expect(list.formId).toBe(PICKED[id]);
      return;
    }
    const about = `${list.title} ${pluralOf(list.wording.noun)} ${list.interests.join(' ')}`.toLowerCase().split(/[^a-z]+/);
    const { alsoAtHome = [], topics: own } = catalogue[list.formId];
    const topics = [...own, ...alsoAtHome];
    expect(about.some((word) => topics.includes(word))).toBe(true);
  });

  it('records its source', () => {
    const { source } = bodyOf(id);
    expect(source).toMatchObject(list.source);
    expect(source).toMatchObject({ name: 'Wikidata', licence: 'CC0 1.0' });
    expect(source.url).toMatch(/^https:\/\//);
    expect(source.query).toMatch(/^SELECT /);
    expect(source.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(source.retrieved).toISOString().slice(0, 10)).toBe(source.retrieved);
    expect(Date.parse(source.retrieved)).toBeLessThanOrEqual(Date.now());
  });

  it('has sound items', () => {
    const collection = bodyOf(id);
    const { items } = collection;
    expect(collection).toMatchObject({ id, title: list.title, kind: list.kind, formId: list.formId, ranked: false });
    expect(items).toHaveLength(counts[id]);
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    expect(items.filter((item) => !ID.test(item.id))).toEqual([]);
    expect(items.filter((item) => !item.title.trim() || item.title.length > 120)).toEqual([]);
    // A bare Wikidata id means a name was missing.
    expect(items.filter((item) => /^Q\d+$/.test(item.title) || /\bQ\d{3,}\b/.test(item.subtitle ?? ''))).toEqual([]);

    const isPlaces = !placeless.includes(id) && !list.interests.some((i) => NOT_PLACES.includes(i));
    const badCoords = items.filter(({ lat, lng }) =>
      lat === undefined || lng === undefined
        ? isPlaces || lat !== lng
        : Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0),
    );
    expect(badCoords).toEqual([]);

    const facts = items.flatMap((item) => Object.entries(item.facts ?? {}));
    expect(facts.filter(([, value]) => value === '' || value === null || Number.isNaN(value))).toEqual([]);
    const thisYear = new Date().getFullYear();
    expect(facts.filter(([key, year]) => key === 'year' && !(Number(year) >= 1896 && Number(year) <= thisYear))).toEqual([]);
    expect(facts.filter(([key, iso]) => key === 'iso2' && !/^[A-Z]{2}$/.test(String(iso)))).toEqual([]);
    expect(facts.filter(([key, m]) => (key === 'elevation' || (key === 'heightM' && id !== 'wainwrights')) && !(Number(m) >= 914 && Number(m) <= 8850))).toEqual([]);
  });

  it('makes a tracker', () => {
    expect(createTracker(bodyOf(id)).queue).toHaveLength(counts[id]);
  });
});

it('loads no list until it is asked for', () => {
  jest.resetModules();
  const loaded: string[] = [];
  for (const { id } of communityLists) {
    jest.doMock(`../${id}.json`, () => {
      loaded.push(id);
      return { id };
    });
  }
  expect(jest.requireActual<typeof import('..')>('..').communityLists).toHaveLength(communityLists.length);
  expect(loaded).toEqual([]);
});

it('gives each list a dynamic import of its own file, and nothing else', () => {
  const index = fs.readFileSync('src/data/community/index.ts', 'utf8');
  const pairs = [...index.matchAll(/^    id: "([^"]+)",$|import\('\.\/([^']+)\.json'\)/gm)].map((m) => m[1] ?? m[2]);
  expect(pairs).toEqual(communityLists.flatMap(({ id }) => [id, id]));
  expect(index).not.toMatch(/^import (?!type)|require\(/m);
  const files = fs.readdirSync('src/data/community').filter((name) => name.endsWith('.json'));
  expect(files.sort()).toEqual(communityLists.map(({ id }) => `${id}.json`).sort());
});
