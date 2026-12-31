import { strToU8 } from 'fflate';

import { DATE, xlsx, type Written } from '../__fixtures__/makeXlsx';
import {
  assign, blankTemplate, buildRows, dateClues, IGNORE, planFor, readFile, readPasted, runNow, sheetFileName, suggestName,
  TARGETS, toSpreadsheet, type BuildOptions, type Plan, type Reading, type Sheet,
} from '..';
import { createTracker, toViews } from '../../tracker';
import type { Collection, Item } from '../../types';
import { admit, sendBack } from '../admit';
import { bandOf, readDate, readDegrees, readDone, readLink, readOrder, readRating, scaleOf } from '../values';
import { csvCell } from '../write';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

const NOW = new Date('2026-12-29T12:00:00Z');
const OPTIONS: BuildOptions = { now: NOW, doneWord: 'watched', existing: [], limits: { title: 120, note: 2000 } };

const sheetOf = (rows: Written[][]): Sheet => runNow(readFile(xlsx({ sheets: [{ rows }] }), 'a.xlsx')).sheets[0];
const pasted = (text: string): Sheet => runNow(readPasted(text)).sheets[0];
const read = (sheet: Sheet, plan: Plan = planFor(sheet), options: Partial<BuildOptions> = {}): Reading =>
  runNow(buildRows(sheet, plan, { ...OPTIONS, ...options }));
const targets = (sheet: Sheet, plan = planFor(sheet)) => plan.columns.map(({ target }) => target);

describe('dates', () => {
  it('reads them however they are written', () => {
    const cases: [Parameters<typeof readDate>[0], string, string?][] = [
    ['2025-04-03', '2025-04-03'],
    ['2025/4/3', '2025-04-03'],
    ['2025-04-03T19:30:00Z', '2025-04-03', '19:30'],
    ['25/12/2024', '2024-12-25'],
    ['3.4.2025', '2025-04-03'],
    ['3 April 2025', '2025-04-03'],
    ['3rd of Apr 25', '2025-04-03'],
    ['Thursday, 3 April 2025', '2025-04-03'],
    ['April 3, 2025', '2025-04-03'],
    ['03-Apr-2025 7:30 pm', '2025-04-03', '19:30'],
    ['1/2/49', '2049-02-01'],
    ['1/2/50', '1950-02-01'],
    [45292, '2024-01-01'],
    ['45292', '2024-01-01'],
    [{ on: '2024-01-01' }, '2024-01-01'],
    ];
    for (const [cell, on, at] of cases) expect(readDate(cell)).toEqual(at ? { on, at } : expect.objectContaining({ on }));
  });

  it.each(['31/02/2025', '13/13/2025', 'April 2025', '2024', 'soon', '', 7, 1999, true, null, '1/2/20255', '99/99/99'])(
    'does not make a date of %p', (cell) => expect(readDate(cell)).toBeNull(),
  );

  it('puts the day first, says when it had to guess, and takes the only sense there is', () => {
    expect(readDate('03/04/2025')).toEqual({ on: '2025-04-03', either: true });
    expect(readDate('03/04/2025', { monthFirst: true })).toEqual({ on: '2025-03-04', either: true });
    expect(readDate('04/04/2025')).toEqual({ on: '2025-04-04' });
    expect(readDate('12/25/2024')).toEqual({ on: '2024-12-25', american: true });
    expect(readDate('25/12/2024', { monthFirst: true })).toEqual({ on: '2024-12-25' });
  });
});

describe('done, ratings, places, links and order', () => {
  it('knows yes from no', () => {
    for (const yes of ['yes', 'Y', 'x', 'X', '✓', '✔️', 'TRUE', true, 1, '1', 'Done.', 'watched', '3/4/2025', { on: '2025-01-01' }, 45292]) {
      expect(readDone(yes)).toBe(true);
    }
    for (const no of ['no', 'N', '', null, false, 0, '-', 'to watch', 'Not yet', '☐', '✗']) expect(readDone(no)).toBe(false);
    for (const neither of ['maybe', 7, 'Dave']) expect(readDone(neither)).toBeNull();
    expect(readDone('Bagged', 'bagged')).toBe(true);
  });

  it('turns any rating into one out of 10', () => {
    const cases: [Parameters<typeof readRating>[0], 5 | 10 | 100, number | null][] = [
      [4, 5, 8], [4.5, 5, 9], [7.5, 10, 7.5], [85, 100, 8.5], ['8/10', 5, 8], ['4 / 5', 10, 8], ['3 out of 4', 10, 7.5],
      ['★★★★☆', 10, 8], ['★★★½', 10, 7], ['****', 10, 8], ['4 stars', 10, 8], ['85%', 10, 8.5], ['7,5', 10, 7.5], [0, 5, 0],
      [6, 5, null], ['good', 5, null], ['', 5, null], [-1, 5, null], ['11/10', 10, null], ['5/0', 10, null],
    ];
    for (const [cell, scale, score] of cases) expect([cell, readRating(cell, scale)]).toEqual([cell, score]);
    expect([bandOf(10), bandOf(7.1), bandOf(7), bandOf(4), bandOf(0)]).toEqual(['loved', 'loved', 'liked', 'meh', 'meh']);
  });

  it('works out what ratings are out of', () => {
    expect(scaleOf('Rating', [1, 4, 5])).toBe(5);
    expect(scaleOf('Rating', [1, 4, 9])).toBe(10);
    expect(scaleOf('Rating', [1, 4, 95])).toBe(100);
    expect(scaleOf('Score /10', [1, 4])).toBe(10);
    expect(scaleOf('Rating (out of 5)', [])).toBe(5);
    expect(scaleOf('Stars', [])).toBe(5);
  });

  it('reads places, links and order, and nothing dangerous as a link', () => {
    expect([readDegrees('51.5° N', 90), readDegrees('0.12 W', 180), readDegrees(91, 90), readDegrees('51.5 W', 90)]).toEqual([51.5, -0.12, null, null]);
    expect([readOrder('#3'), readOrder('2nd'), readOrder(1.5), readOrder('first')]).toEqual([3, 2, 1.5, null]);
    expect(readLink('www.bfi.org.uk/film')).toBe('https://www.bfi.org.uk/film');
    for (const bad of ['javascript:alert(1)', 'file:///c:/x', 'data:text/html,x', 'https://a b.com', 'hello', `https://a.com/${'x'.repeat(600)}`]) {
      expect(readLink(bad)).toBeNull();
    }
  });
});

describe('working out what the columns are', () => {
  it('goes by the headings', () => {
    const sheet = pasted('Film\tWatched on\tMy rating (out of 5)\tNotes\tDirector\tIMDb\tBudget\nUp\t01/02/2024\t4\tCried\tPete Docter\thttps://imdb.com/x\t£5m\n');
    const plan = planFor(sheet);
    expect(plan.headings).toBe(0);
    expect(targets(sheet)).toEqual(['title', 'doneOn', 'rating', 'note', 'detail', 'link', IGNORE]);
    expect(plan.columns[2].scale).toBe(5);
  });

  it('goes by the contents when there are none', () => {
    const sheet = pasted('Up\t01/02/2024\t★★★★\thttps://a.com/1\nHeat\t03/02/2024\t★★★\thttps://a.com/2\n');
    expect(planFor(sheet).headings).toBeNull();
    expect(targets(sheet)).toEqual(['title', 'doneOn', 'rating', 'link']);
  });

  it('tells a column of ticks from a column of dates under the same heading', () => {
    expect(targets(pasted('Pub\tVisited\nThe Eagle\tyes\nThe Ship\t\n'))).toEqual(['title', 'done']);
    expect(targets(pasted('Pub\tVisited\nThe Eagle\t1 May 2024\nThe Ship\t\n'))).toEqual(['title', 'doneOn']);
  });

  it('finds headings under a title, and none in a plain list', () => {
    const sheet = sheetOf([['My films of the year'], [], ['Film', 'Seen'], ['Up', 'x']]);
    expect([planFor(sheet).headings, sheet.rows[1].number]).toEqual([1, 3]);
    expect(planFor(pasted('Up\nHeat\nBook club')).headings).toBeNull();
    expect(planFor(pasted('Film\nUp')).headings).toBe(0);
    expect(planFor(pasted('Walk the dog\tyes\nFilm the cat\tno')).headings).toBeNull();
    expect(planFor(pasted('Up\tno\nHeat\tno')).headings).toBeNull();
    expect(planFor(pasted('Up\tdone\nHeat\t\nSeven\tdone')).headings).toBeNull();
    expect(targets(pasted('Lock, Stock and Two Smoking Barrels\tyes\tBrit\nThe Assassination of Jesse James\tno\tWestern'))[0]).toBe('title');
    expect(planFor(sheetOf([['Whatever', 'Wotsit'], ['Up', 4], ['Heat', 5]])).headings).toBe(0);
  });

  it('always has a name, and gives each job to one column only', () => {
    expect(targets(sheetOf([[1, 2], [3, 4]]))).toContain('title');
    const sheet = pasted('Name\tTitle\nA\tB\n');
    expect(targets(sheet).filter((id) => id === 'title')).toHaveLength(1);
    const moved = assign(planFor(sheet), 1, 'title');
    expect(targets(sheet, moved)).toEqual([IGNORE, 'title']);
    expect(targets(sheet, assign(assign(moved, 0, IGNORE), 1, IGNORE))).toEqual([IGNORE, IGNORE]);
  });

  it('knows every heading it writes itself, and no two targets the same way', () => {
    const template = runNow(readFile(strToU8(`${blankTemplate()}x\r\n`), 'a.csv')).sheets[0];
    const guessed = planFor(template);
    expect(guessed.headings).toBe(0);
    // An empty column goes by its heading alone.
    expect([...targets(template, guessed)].sort()).toEqual(TARGETS.map(({ id }) => id).sort());
    expect(new Set(TARGETS.map(({ id }) => id)).size).toBe(TARGETS.length);
  });

  it('says how sure it can be of the dates', () => {
    const sheet = pasted('Film\tSeen on\nUp\t03/04/2025\nHeat\t12/25/2024\nSeven\t20/04/2025\n');
    expect(dateClues(sheet.rows, 1)).toEqual({ either: 1, american: 1 });
  });
});

describe('what will come in', () => {
  it('reads a row of everything', () => {
    const sheet = pasted(
      'Film\tWatched\tDate watched\tStars\tNotes\tDue\tLink\tLat\tLong\tGenre\tTags\n' +
      'Up\tyes\t03/04/2025\t4.5\tCried twice\t\thttps://a.com/up\t51.5\t-0.12\tFamily\tsad, balloons\n' +
      'Heat\t\t\t\t\t31/12/2026\t\t\t\tCrime\t\n',
    );
    const { rows, skipped, troubles } = read(sheet);
    expect(rows).toEqual([
      {
        row: 2, done: true, doneAt: new Date(2025, 3, 3, 12).toISOString(), score: 9, note: 'Cried twice\nhttps://a.com/up',
        item: { title: 'Up', lat: 51.5, lng: -0.12, group: 'Family', tags: ['sad', 'balloons'] },
      },
      { row: 3, done: false, due: { on: '2026-12-31' }, item: { title: 'Heat', group: 'Crime' } },
    ]);
    expect([skipped, troubles]).toEqual([[], []]);
  });

  it('leaves out rows with no name or one already there, and says which', () => {
    const sheet = sheetOf([['Film', 'Notes'], ['Up'], [null, 'no name'], ['UP '], [], ['Amélie'], ['Heat']]);
    const { rows, skipped, blank } = read(sheet, undefined, { existing: ['Amelie'] });
    expect(rows.map(({ item }) => item.title)).toEqual(['Up', 'Heat']);
    expect(skipped).toEqual([
      { row: 3, reason: 'no-name', title: '' },
      { row: 4, reason: 'repeated', title: 'UP' },
      { row: 6, reason: 'already-there', title: 'Amélie' },
    ]);
    expect(blank).toBe(1);
  });

  it('shortens names and notes to what fits, keeping a link whole', () => {
    const sheet = sheetOf([['Film', 'Notes', 'Link'], ['x'.repeat(200), 'y'.repeat(3000), 'https://a.com/b']]);
    const { rows: [row], shortened } = read(sheet);
    expect([row.item.title.length, row.note!.length, row.note!.endsWith('\nhttps://a.com/b'), shortened]).toEqual([120, 2000, true, 1]);
  });

  it('says what it could not use, and where it is', () => {
    const sheet = pasted(
      'Film\tWatched\tDate watched\tRating /10\tDue\n' +
      'A\tyes\t1/1/2030\t5\t\nB\tno\t\t8\t\nC\tperhaps\t\t\tsometime\nD\t\t31/02/2025\t\t\nE\tyes\t\tlovely\t\n',
    );
    const { rows, troubles } = read(sheet);
    expect(rows.map(({ done, doneAt, score }) => [done, doneAt, score])).toEqual([
      [true, undefined, 5], [false, undefined, undefined], [false, undefined, undefined], [true, undefined, undefined], [true, undefined, undefined],
    ]);
    expect(troubles.map(({ row, column }) => `${column}${row}`)).toEqual(['C2', 'D3', 'B4', 'E4', 'C5', 'D6']);
    for (const { text } of troubles) expect(text).toMatch(/\.$/);
  });

  it('believes a plain no over a day, whichever column comes first', () => {
    for (const text of ['Film\tWatched\tDate watched\nUp\tno\t1/2/2024\n', 'Film\tDate watched\tWatched\nUp\t1/2/2024\tno\n']) {
      const { rows, troubles } = read(pasted(text));
      expect(rows[0]).toMatchObject({ done: false });
      expect(rows[0].doneAt).toBeUndefined();
      expect(troubles).toHaveLength(1);
      expect(troubles[0].text).toMatch(/says it is not done/);
    }
  });

  it('ticks something rated when the sheet does not say either way', () => {
    const { rows, tickedByRating } = read(pasted('Film\tRating\nUp\t4\nHeat\t\n'));
    expect(rows.map(({ done }) => done)).toEqual([true, false]);
    expect(tickedByRating).toBe(1);
  });

  it('puts things in the order the sheet gives', () => {
    const { rows } = read(pasted('Rank\tFilm\n3\tC\n1\tA\n\tZ\n2\tB\n'));
    expect(rows.map(({ item }) => item.title)).toEqual(['A', 'B', 'C', 'Z']);
  });

  it('wants both halves of a place', () => {
    const { rows, troubles } = read(pasted('Pub\tLatitude\tLongitude\nThe Eagle\t52.2\t\n'));
    expect(rows[0].item).toEqual({ title: 'The Eagle' });
    expect(troubles).toHaveLength(1);
  });

  it('reads recipes: ingredients, method, how many it feeds, and where it is from', () => {
    const sheet = sheetOf([
      ['Recipe', 'Ingredients', 'Method', 'Serves', 'Prep time', 'Cook time', 'Link'],
      ['Leek soup', '3 leeks\n500 ml stock', '1. Chop.\n2. Simmer for 20 minutes.', 4, '10 mins', '0:45', 'https://example.com/soup'],
      ['Toast', 'x\n'.repeat(60), null, 'loads', null, null, null],
    ]);
    expect(targets(sheet)).toEqual(['title', 'ingredients', 'method', 'serves', 'prepMinutes', 'cookMinutes', 'link']);
    const { rows, troubles } = read(sheet);
    expect(rows[0]).toEqual({
      row: 2, done: false,
      item: {
        title: 'Leek soup',
        details: {
          kind: 'recipe', serves: 4, prepMinutes: 10, cookMinutes: 45, sourceUrl: 'https://example.com/soup',
          ingredients: [{ quantity: '3', name: 'leeks' }, { quantity: '500 ml', name: 'stock' }],
          method: ['Chop.', 'Simmer for 20 minutes.'],
        },
      },
    });
    expect(troubles.map(({ column }) => column)).toEqual(['B', 'D']);
  });

  it('keeps names from the file away from object properties', () => {
    const { rows } = read(pasted('Film\tSection\n__proto__\tconstructor\nconstructor\t__proto__\n'));
    expect(rows.map(({ item }) => item.title)).toEqual(['__proto__', 'constructor']);
  });
});

describe('onto a list', () => {
  const list = (kind: Collection['kind'] = 'queue'): Collection => ({
    id: 'l', title: 'Films', kind, formId: 'cinema-tickets', ranked: true, wording: { done: 'watched', todo: 'to watch', noun: 'film' }, items: [],
  });
  const arrivals = (text: string) =>
    read(pasted(text)).rows.map((row, i) => ({ ...row, item: { ...row.item, id: `n${i}` } as Item }));

  it('ticks, dates and rates all at once, best first in each band', () => {
    const collection = list();
    const tracker = admit(collection, createTracker(collection), arrivals('Film\tRating /10\nA\t9\nB\t10\nC\t5\nD\t2\nE\t\n'));
    expect(tracker.ratings).toEqual({ loved: ['n1', 'n0'], liked: ['n2'], meh: ['n3'] });
    expect(tracker.queue).toEqual(['n4']);
    const scores = toViews(collection, tracker).map(({ title, score }) => [title, score]);
    expect(Object.fromEntries(scores)).toMatchObject({ B: 10, C: 7, D: 4 });
  });

  it('fits new ratings among the old, below their equals', () => {
    const collection = list();
    const first = admit(collection, createTracker(collection), arrivals('Film\tRating /10\nA\t10\nB\t8\n'));
    const second = admit(collection, first, [
      { item: { id: 'x', title: 'X' }, done: true, score: 9 },
      { item: { id: 'y', title: 'Y' }, done: true, score: 10 },
      { item: { id: 'n0', title: 'A again' }, done: false },
    ]);
    expect(second.ratings.loved).toEqual(['n0', 'y', 'x', 'n1']);
    expect(second.customItems).toHaveLength(4);
    // And off again, leaving no trace.
    expect(sendBack(second, ['x', 'y'])).toEqual(first);
  });

  it('keeps a checklist in the order of the sheet, ticked or not', () => {
    const collection = list('checklist');
    const tracker = admit(collection, createTracker(collection), arrivals('Item\tGot\nMilk\tyes\nEggs\t\nTea\tyes\n'));
    expect(toViews(collection, tracker).filter(({ status }) => status === 'done')).toHaveLength(2);
    expect(tracker.order).toEqual(['n0', 'n1', 'n2']);
    expect(tracker.queue).toEqual(['n1']);
  });

  it('goes out as a spreadsheet and comes back the same', () => {
    const collection = list();
    const sheet = sheetOf([
      ['Film', 'Date watched', 'Rating (out of 10)', 'Notes', 'Due', 'Section', 'Detail', 'Tags', 'Latitude', 'Longitude', 'Ingredients', 'Method', 'Serves', 'Link'],
      ['=HYPERLINK("https://example.com","x")', { v: 45292, s: DATE }, 10, '+44 "quoted", and\nanother line', null, '-dash', '@home', 'a, b', -51.5, -0.12, '2 eggs\nsalt', 'Beat.\nFry.', 2, 'https://example.com/a'],
      ["'=already", null, null, "'quoted'", '2027-01-05', null, null, null, null, null, null, null, null, null],
      ['Amélie 🎈', { v: 45293, s: DATE }, 6, null, null, null, null, null, null, null, '1 onion, sliced, washed, dried', 'Only one step', null, null],
    ]);
    const start = read(sheet).rows;
    expect(start).toHaveLength(3);
    const before = admit(collection, createTracker(collection), start.map((row, i) => ({ ...row, item: { ...row.item, id: `n${i}` } as Item })));
    const csv = toSpreadsheet(toViews(collection, before));
    // Nothing a spreadsheet would run.
    const written = runNow(readFile(strToU8(csv.replace(/'/g, '’')), 'x.csv')).sheets[0];
    for (const row of written.rows.slice(1)) for (const cell of row.cells) {
      if (typeof cell === 'string' && Number.isNaN(Number(cell))) expect(cell).not.toMatch(/^[=+\-@\t\r]/);
    }
    const again = read(runNow(readFile(strToU8(csv), 'x.csv')).sheets[0]).rows;
    const after = admit(collection, createTracker(collection), again.map((row, i) => ({ ...row, item: { ...row.item, id: `n${i}` } as Item })));
    const plain = (tracker: typeof before) =>
      toViews(collection, tracker).map(({ id: _id, rank: _rank, ...rest }) => rest).sort((a, b) => (a.title < b.title ? -1 : 1));
    expect(plain(after)).toEqual(plain(before));
  });

  it('says when somebody went back, and leaves that out on the way in', () => {
    const collection = list();
    const item = { ...toViews(collection, admit(collection, createTracker(collection), arrivals('Film\tSeen\tNotes\nUp\tyes\tCried\n')))[0], id: 'n0' };
    const csv = toSpreadsheet([{ ...item, visits: [{ at: '2026-03-01T12:00:00Z', note: '=again' }, { at: '2026-04-02T12:00:00Z' }] }]);
    expect(csv).toContain('"2026-03-01: =again\n2026-04-02"');
    expect(read(runNow(readFile(strToU8(csv), 'x.csv')).sheets[0]).rows).toMatchObject([{ note: 'Cried', done: true }]);
    expect(blankTemplate()).not.toContain('Later visits');
    expect(toSpreadsheet([item])).not.toContain('Later visits');
  });

  it('guards every way a formula can begin', () => {
    expect(['=1', '+1', '-1', '@a', '\t=1', "'=1", 'fine', 'a,b', 'a"b', ' a'].map((text) => csvCell(text))).toEqual([
      "'=1", "'+1", "'-1", "'@a", "\"'\t=1\"", "''=1", 'fine', '"a,b"', '"a""b"', '" a"',
    ]);
    expect([csvCell('-0.5', true), csvCell('-0.5+1', true)]).toEqual(['-0.5', "'-0.5+1"]);
  });
});

it('names files and lists sensibly', () => {
  expect(suggestName('my_films-2024 (2).xlsx', 'Sheet1', false, 60)).toBe('My films 2024');
  expect(suggestName('Book1.xlsx', 'Pubs to visit', false, 60)).toBe('Pubs to visit');
  expect(suggestName('Lists.xlsx', 'Pubs', true, 60)).toBe('Pubs');
  expect(suggestName('Book1.xlsx', 'Sheet1', true, 60)).toBe('');
  expect(suggestName('', '', false, 60)).toBe('');
  expect([sheetFileName('Pubs / bars: 2024?'), sheetFileName('...')]).toEqual(['Pubs bars 2024.csv', 'My list.csv']);
});
