import type { Collection, Tracker } from '@/core';

import { dueWords } from '../dueWords';
import { pack, type Placed } from '../pack';
import { passes, plain, searchLists } from '../search';
import { bigOnes, footprint, lastTicked, unitsAcross } from '../sizes';

const overlap = (a: Placed, b: Placed) =>
  a.x < b.x + b.units && b.x < a.x + a.units && a.y < b.y + b.height && b.y < a.y + a.height;

describe('pack', () => {
  const parcels = Array.from({ length: 30 }, (_, i) => {
    const forms = ['cinema-tickets', 'plain', 'beer-mats', 'departure-board', 'plain'] as const;
    const size = footprint(forms[i % 5], i % 4 === 0);
    return { id: String(i), ...size };
  });

  it.each([6, 8, 10, 16])('places everything once, inside the desk, touching nothing (%i units)', (units) => {
    const { placed, height } = pack(parcels, units, 20);
    expect(placed.map((p) => p.id).sort()).toEqual(parcels.map((p) => p.id).sort());
    placed.forEach((one, i) => {
      expect(one.x).toBeGreaterThanOrEqual(0);
      expect(one.x + one.units).toBeLessThanOrEqual(units);
      expect(one.y + one.height).toBeLessThanOrEqual(height);
      placed.slice(i + 1).forEach((other) => expect(overlap(one, other)).toBe(false));
    });
  });

  it('starts with the first list and never leaves one far behind', () => {
    const order = pack(parcels, 6, 20).placed.map((p) => Number(p.id));
    expect(order[0]).toBe(0);
    order.forEach((id, place) => expect(Math.abs(id - place)).toBeLessThanOrEqual(8));
  });

  it('copes with nothing, and with something wider than the desk', () => {
    expect(pack([], 6, 20)).toEqual({ placed: [], height: 0 });
    expect(pack([{ id: 'a', units: 9, height: 10 }], 6, 20).placed[0].units).toBe(6);
  });
});

describe('sizes', () => {
  it('rules the desk in even units, never fewer than six', () => {
    for (const width of [280, 335, 520, 704, 900, 1120]) {
      expect(unitsAcross(width) % 2).toBe(0);
      expect(unitsAcross(width)).toBeGreaterThanOrEqual(6);
    }
  });
  it('draws pinned lists large first, then the latest used', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect([...bigOnes(ids, { c: 5, e: 9 }, ['f'], 3)].sort()).toEqual(['c', 'e', 'f']);
    expect(bigOnes(['a', 'b'], {}, [], 3).size).toBe(2);
  });
  it('finds the last tick, ignoring what is not done', () => {
    expect(lastTicked(undefined)).toBe(0);
    const entries = {
      a: { itemId: 'a', status: 'done', doneAt: '2026-01-02T00:00:00Z' },
      b: { itemId: 'b', status: 'todo', doneAt: '2026-05-02T00:00:00Z' },
    };
    expect(lastTicked({ entries } as unknown as Tracker)).toBe(Date.parse('2026-01-02T00:00:00Z'));
  });
});

describe('dueWords', () => {
  const today = '2026-12-29'; // a Tuesday
  it.each([
    ['2026-12-29', '19:30', 'Today, 19:30'],
    ['2026-12-30', undefined, 'Tomorrow'],
    ['2027-01-01', undefined, 'Friday'],
    ['2027-01-03', undefined, 'Sunday'],
    ['2027-01-04', undefined, 'Monday'],
    ['2026-12-28', undefined, 'Since yesterday'],
    ['2026-12-26', undefined, '3 days late'],
    ['2026-12-08', undefined, '3 weeks late'],
  ])('%s %s', (on, at, words) => expect(dueWords({ on, at }, today)).toBe(words));
});

describe('search', () => {
  const list = (id: string, title: string, items: string[]) =>
    ({ id, title, formId: 'plain', items: items.map((name) => ({ id: name, title: name })) }) as unknown as Collection;
  const films = list('films', 'Films', ['Amélie', 'Jaws']);
  const books = list('books', 'Books', ['Emma']);
  const tracker = (queue: string[]) => ({ queue, customItems: [], entries: {} }) as unknown as Tracker;

  it('ignores accents and case', () => {
    expect(plain(' Amélie ')).toBe('amelie');
    const { lists, hits } = searchLists('AMELIE', [films, books], {});
    expect(lists).toEqual([]);
    expect(hits.map((hit) => hit.item.title)).toEqual(['Amélie']);
  });
  it('finds lists by name', () => {
    expect(searchLists('boo', [films, books], {}).lists).toEqual([books]);
  });
  it('sorts lists into going, fresh, finished and shared', () => {
    expect(passes('fresh', films, tracker(['Amélie', 'Jaws']))).toBe(true);
    expect(passes('going', films, tracker(['Jaws']))).toBe(true);
    expect(passes('finished', films, tracker([]))).toBe(true);
    expect(passes('shared', films, tracker([]), 'private')).toBe(false);
    expect(passes('shared', films, tracker([]), 'friends')).toBe(true);
  });
});
