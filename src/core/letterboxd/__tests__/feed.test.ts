import { feedXml } from '../__fixtures__/makeExport';
import { FeedChanged, filmsFrom, parseFeed } from '../feed';
import { feedAddress, readUsername } from '../username';

const TODAY = '2026-12-29';
const read = (...args: Parameters<typeof feedXml>) => parseFeed(feedXml(...args), TODAY);

it('reads the diary and passes over the lists', () => {
  const lines = read([
    { title: 'Heat & Dust', year: 1983, on: '2026-12-27', stars: '3.5', id: 2 },
    { title: 'Heat', year: 1995, on: '2026-12-20', stars: '4.5', review: 'Coffee.<br/>Then &#39;guns&#39;.', rewatch: true },
    { title: 'Alien', year: 1979 },
  ], { lists: 3 });
  expect(lines.map(({ film }) => film)).toEqual([
    { title: 'Heat & Dust', year: 1983, seen: true, days: ['2026-12-27'], stars: 3.5, link: 'https://letterboxd.com/film/heat-dust/' },
    { title: 'Heat', year: 1995, seen: true, days: ['2026-12-20'], stars: 4.5, review: "Coffee.\nThen 'guns'.", link: 'https://letterboxd.com/film/heat/' },
    { title: 'Alien', year: 1979, seen: true, days: [], link: 'https://letterboxd.com/film/alien/' },
  ]);
  expect(JSON.stringify(lines)).not.toMatch(/madeup|poster/i);
});

it('has a new print when the rating or the review changes, and the same when nothing has', () => {
  const heat = { title: 'Heat', year: 1995, on: '2026-12-20', stars: '4.0' };
  const print = (entry: Parameters<typeof feedXml>[0][number]) => read([entry])[0].print;
  expect(print(heat)).toBe(print({ ...heat }));
  expect(print({ ...heat, stars: '4.5' })).not.toBe(print(heat));
  expect(print({ ...heat, review: 'Yes' })).not.toBe(print(heat));
});

it('is content with an empty diary', () => {
  expect(read([], { lists: 0 })).toEqual([]);
  expect(read([], { lists: 2 })).toEqual([]);
});

it.each([
  ['a web page', '<!DOCTYPE html><html><body>Hello</body></html>'],
  ['nothing', ''],
  ['another sort of feed', '<feed><entry><title>x</title></entry></feed>'],
  ['one with entities of its own', '<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY a "b">]><rss><channel/></rss>'],
  ['one cut off half way', feedXml([{ title: 'Heat', year: 1995 }]).slice(0, 900)],
  ['one with its names changed', feedXml([{ title: 'Heat', year: 1995 }], { lists: 0 }).replace(/filmTitle/g, 'movieName')],
  ['one far too long', 'x'.repeat(3 * 1024 * 1024)],
])('says it has changed: %s', (_, xml) => {
  expect(() => parseFeed(xml, TODAY)).toThrow(FeedChanged);
});

it('makes one film of several evenings, with the latest rating', () => {
  const films = filmsFrom(read([
    { title: 'Heat', year: 1995, on: '2026-12-01', stars: '3.0', review: 'Hm.', id: 1 },
    { title: 'Heat', year: 1995, on: '2026-12-20', stars: '4.5', id: 2 },
  ]));
  expect(films).toEqual([expect.objectContaining({ days: ['2026-12-01', '2026-12-20'], stars: 4.5, review: 'Hm.' })]);
});

it('takes a name however it is given, and nothing that is not one', () => {
  for (const typed of ['Dave_1', ' @dave_1 ', 'https://letterboxd.com/dave_1/films/', 'letterboxd.com/Dave_1']) {
    expect(readUsername(typed)).toBe('dave_1');
  }
  for (const typed of ['', 'dave smith', 'dave@example.com', '../admin', 'https://evil.com/dave', 'dave?x=1', 'x'.repeat(41)]) {
    expect(readUsername(typed)).toBeNull();
  }
  expect(feedAddress('dave_1')).toBe('https://letterboxd.com/dave_1/rss/');
});
