import { paceFor, timelineOf, toViews, createTracker, setDue, type Collection, type Tracker } from '@/core';

import { paceWords } from '../timeline/paceWords';
import { foldWords, stripOf, type Strip } from '../timeline/strip';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

const now = new Date(2026, 11, 28, 10);
const today = '2026-12-28';
const list = (count: number): Collection => ({
  id: 'l',
  title: 'List',
  kind: 'queue',
  formId: 'plain',
  ranked: true,
  wording: { done: 'done', todo: 'to do', noun: 'job' },
  items: Array.from({ length: count }, (_, index) => ({ id: `i${index}`, title: `Item ${index}` })),
});

function strip(collection: Collection, tracker: Tracker, open: string[] = []): Strip {
  return stripOf({
    timeline: timelineOf(tracker, collection),
    items: toViews(collection, tracker, { now }),
    today,
    openYears: new Set(open),
  });
}
const kinds = (result: Strip) => result.pieces.map(({ piece }) => piece.kind);
const at = (date: string) => `${date}T12:00:00.000Z`;

it('says so on both sides when there is nothing at all', () => {
  const collection = list(3);
  expect(kinds(strip(collection, createTracker(collection)))).toEqual([
    'tip', 'no-plans', 'today', 'no-history', 'coil',
  ]);
});

it('runs from the furthest plan, through today, to the oldest thing done', () => {
  const collection = list(6);
  let tracker = createTracker(collection, {
    done: [
      { itemId: 'i0', doneAt: at('2026-12-27') },
      { itemId: 'i1', doneAt: at('2026-12-27') },
      { itemId: 'i2', doneAt: at('2026-08-01') },
    ],
  });
  tracker = setDue(tracker, 'i3', '2027-01-05');
  tracker = setDue(tracker, 'i4', '2026-12-20');
  tracker = { ...tracker, target: { finishBy: '2027-06-30', setOn: '2026-12-01' } };
  const result = strip(collection, tracker);
  expect(result.pieces.map(({ key }) => key)).toEqual([
    'tip',
    'month-2027-06-true', 'target',
    'fold-2027-01', 'month-2027-01-true', 'i3',
    'i4', 'today',
    'year-2026', 'month-2026-12-false', 'i1', 'i0',
    'fold-2026-08', 'month-2026-08-false', 'i2',
    'coil',
  ]);
  const piece = (key: string) => result.pieces.find((one) => one.key === key)?.piece;
  expect(piece('fold-2027-01')).toMatchObject({ months: 4, ahead: true });
  expect(piece('fold-2026-08')).toMatchObject({ months: 3, ahead: false });
  expect(piece('i0')).toMatchObject({ showDay: false });
});

it('leaves no gap or overlap between pieces, at any text size', () => {
  const collection = list(30);
  const tracker = createTracker(collection, {
    done: collection.items.map(({ id }, index) => ({ itemId: id, doneAt: at(`2026-0${(index % 9) + 1}-10`) })),
  });
  const result = stripOf({
    timeline: timelineOf(tracker, collection),
    items: toViews(collection, tracker, { now }),
    today,
    openYears: new Set(),
    scale: 1.3,
  });
  result.pieces.forEach(({ top, height }, index) => {
    expect(top + height).toBe(result.pieces[index + 1]?.top ?? result.height);
  });
  expect(new Set(result.pieces.map(({ key }) => key)).size).toBe(result.pieces.length);
});

it('rolls up all but the last two years of a long history, and unrolls on request', () => {
  const collection = list(60);
  const tracker = createTracker(collection, {
    done: collection.items.map(({ id }, index) => ({ itemId: id, doneAt: at(`202${3 + (index % 4)}-05-10`) })),
  });
  const closed = strip(collection, tracker);
  expect(closed.pieces.filter(({ piece }) => piece.kind === 'done')).toHaveLength(30);
  const years = closed.pieces.flatMap(({ piece }) => (piece.kind === 'year' ? [piece] : []));
  expect(years.map(({ year, count, open, folds }) => ({ year, count, open, folds }))).toEqual([
    { year: '2026', count: 15, open: true, folds: false },
    { year: '2025', count: 15, open: true, folds: false },
    { year: '2024', count: 15, open: false, folds: true },
    { year: '2023', count: 15, open: false, folds: true },
  ]);
  expect(years[2].ids).toHaveLength(15);
  const opened = strip(collection, tracker, ['2024']);
  expect(opened.pieces.filter(({ piece }) => piece.kind === 'done')).toHaveLength(45);
});

it('gives each time something was done again a day of its own', () => {
  const collection = list(2);
  const tracker = createTracker(collection, {
    done: [
      { itemId: 'i0', doneAt: at('2024-07-03') },
      { itemId: 'i1', doneAt: at('2025-02-10') },
    ],
  });
  const picture = { id: 'p', uri: 'file:///p.jpg', width: 4, height: 3 } as never;
  const items = toViews(collection, tracker, { now }).map((item) =>
    item.id === 'i0'
      ? { ...item, note: 'The first time', visits: [{ at: at('2025-08-20'), note: 'Back again, and it rained the whole week we were there' }, { at: at('2026-03-01'), picture }] }
      : item,
  );
  const result = stripOf({ timeline: timelineOf(tracker, collection), items, today, openYears: new Set(), yearMaps: true });
  expect(result.pieces.map(({ key }) => key).filter((key) => key.startsWith('i') || key.startsWith('year'))).toEqual([
    'year-2026', 'i0@1', 'year-2025', 'i0@0', 'i1', 'year-2024', 'i0',
  ]);
  const piece = (key: string) => result.pieces.find((one) => one.key === key);
  expect(piece('i0@1')?.piece).toMatchObject({ again: { nth: 3 }, picture, lines: 0 });
  expect(piece('i0@0')?.piece).toMatchObject({ again: { nth: 2 }, lines: 2 });
  expect(piece('i0')?.piece).toMatchObject({ note: 'The first time', lines: 1 });
  expect(piece('year-2025')?.piece).toMatchObject({ count: 2, ids: ['i0', 'i1'] });
  // A note and a picture each make room for themselves; a year makes room for its map.
  expect(piece('i0@0')!.height).toBeGreaterThan(piece('i1')!.height);
  expect(piece('i0@1')!.height).toBeGreaterThan(piece('i1')!.height);
  expect(piece('year-2025')!.height).toBeGreaterThan(100);
  result.pieces.forEach(({ top, height }, index) => {
    expect(top + height).toBe(result.pieces[index + 1]?.top ?? result.height);
  });
});

it('keeps done things that have no date, at the end', () => {
  const collection = list(1);
  const tracker = createTracker(collection, { done: [{ itemId: 'i0', doneAt: '' }] });
  expect(kinds(strip(collection, tracker))).toEqual(['tip', 'no-plans', 'today', 'undated', 'done', 'coil']);
});

it('measures folds in months, then years', () => {
  expect([1, 5, 12, 20, 24, 30].map(foldWords)).toEqual([
    '1 empty month', '5 empty months', '1 empty year', 'over 1 empty year', '2 empty years', 'over 2 empty years',
  ]);
});

describe('paceWords', () => {
  const collection = list(12);
  const words = (finishBy: string, done: string[] = [], setOn = '2026-12-01') => {
    const tracker = createTracker(collection, {
      done: done.map((date, index) => ({ itemId: `i${index}`, doneAt: at(date) })),
    });
    const target = { finishBy, setOn };
    return paceWords(paceFor(tracker, target, now), target, 'job', today, done[done.length - 1] ?? null);
  };

  it('leads with the pace needed', () => {
    expect(words('2027-06-28')).toMatchObject({
      headline: '2 a month',
      rest: 'to finish by 28 Jun 2027',
      forecast: 'Nothing done lately, so there is no telling when.',
    });
  });

  it('counts what it takes to catch up in the list’s own noun', () => {
    expect(words('2027-01-28').standing).toBe('Five jobs behind the line.');
  });

  it('does not nag about a date that has gone', () => {
    expect(words('2026-12-20')).toMatchObject({ headline: '12 to go', rest: 'and 20 Dec has been and gone' });
  });

  it('says how a finished list came in', () => {
    const all = Array.from({ length: 12 }, () => '2026-12-18');
    expect(words('2026-12-31', all).rest).toBe('with 13 days to spare');
    expect(words('2026-12-18', all).rest).toBe('on the very day');
    expect(words('2026-12-17', all).rest).toBe('1 day over');
  });
});

it('gives a long title more of the tape when words are much bigger, and lets nothing overlap', () => {
  const collection = list(2);
  collection.items[0].title = 'The Assassination of Jesse James by the Coward Robert Ford';
  const tracker = createTracker(collection, {
    done: [
      { itemId: 'i0', doneAt: at('2026-12-27') },
      { itemId: 'i1', doneAt: at('2026-12-26') },
    ],
  });
  const { pieces, height } = stripOf({
    timeline: timelineOf(tracker, collection),
    items: toViews(collection, tracker, { now }),
    today,
    openYears: new Set(),
    scale: 2,
    column: 340,
  });
  const tall = (key: string) => pieces.find((one) => one.key === key)!.height;
  expect(tall('i0')).toBeGreaterThan(tall('i1'));
  let top = 0;
  for (const piece of pieces) {
    expect(piece.top).toBe(top);
    top += piece.height;
  }
  expect(height).toBe(top);
});
