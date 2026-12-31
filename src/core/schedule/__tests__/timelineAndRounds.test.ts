import { addItem, applyRating, createTracker, setNote, tick } from '../../tracker';
import { beginRating } from '../../rating';
import type { Collection, Tracker } from '../../types';
import { setDue, setTarget } from '../due';
import { leftLastTime, listOrder, startAgain, untickInPlace } from '../rounds';
import { timelineOf } from '../timeline';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

const LONDON = 'Europe/London';
const shopping: Collection = {
  id: 's',
  title: 'Shopping',
  kind: 'checklist',
  formId: 'plain',
  ranked: false,
  wording: { done: 'got', todo: 'to get', noun: 'thing' },
  items: ['milk', 'bread', 'eggs', 'tea'].map((id) => ({ id, title: id })),
};
const start = createTracker(shopping);
const at = (iso: string) => new Date(iso);

describe('timelineOf', () => {
  it('merges what was done with what is planned, by local month', () => {
    let t = tick(start, 'milk', at('2026-07-31T23:30:00Z')); // 1 August in London
    t = tick(t, 'bread', at('2026-08-01T10:00:00Z'));
    t = setDue(t, 'bread', '2026-09-09'); // done: its due date no longer shows
    t = setDue(t, 'eggs', { on: '2027-01-05', at: '10:00' });
    t = setTarget(t, '2027-01-05', at('2026-12-28T12:00:00Z'), LONDON);
    const { months, undated } = timelineOf(t, shopping, LONDON);
    expect(months.map((m) => [m.month, m.done, m.events.length])).toEqual([
      ['2026-08', 2, 2],
      ['2027-01', 0, 2],
    ]);
    expect(months[0].events.map((e) => e.kind === 'done' && e.itemId)).toEqual(['milk', 'bread']);
    expect(months[1].events).toEqual([
      { kind: 'due', on: '2027-01-05', at: '10:00', itemId: 'eggs', title: 'eggs' },
      { kind: 'target', on: '2027-01-05' },
    ]);
    expect(undated).toEqual([]);
  });

  it('sets aside done items with no usable date', () => {
    const t: Tracker = { ...start, entries: { tea: { itemId: 'tea', status: 'done' } } };
    expect(timelineOf(t, shopping, LONDON)).toEqual({ months: [], undated: ['tea'] });
  });
});

describe('startAgain', () => {
  const now = at('2027-01-02T12:00:00Z');

  it('un-ticks everything and keeps the order, notes and typed-in items', () => {
    let t = addItem(start, { id: 'jam', title: 'Jam' });
    t = { ...t, queue: ['tea', 'jam', 'milk', 'bread', 'eggs'] };
    t = setNote(t, 'milk', 'oat');
    const dragged = t.queue;
    for (const [i, id] of ['jam', 'tea', 'milk'].entries()) {
      t = { ...tick(t, id, at(`2027-01-01T1${i}:00:00Z`)), order: listOrder(shopping, t) };
    }
    t = applyRating(t, beginRating(t.ratings, 'milk', 'loved'));
    const next = startAgain(t, shopping, now);
    expect(next.queue).toEqual(dragged);
    expect(next.entries).toEqual({ milk: { itemId: 'milk', status: 'todo', note: 'oat' } });
    expect(next.customItems).toEqual(t.customItems);
    expect(next.ratings).toEqual({ loved: [], liked: [], meh: [] });
    expect(next.rounds).toEqual({
      completed: 1,
      lastFinishedAt: '2027-01-01T12:00:00.000Z',
      left: ['bread', 'eggs'],
    });
    expect(leftLastTime(next, shopping).map((item) => item.id)).toEqual(['bread', 'eggs']);
    expect(startAgain(tick(next, 'tea', now), shopping, now).rounds?.completed).toBe(2);
  });

  it('keeps dates that still stand and drops those of the finished round', () => {
    let t = setDue(setDue(start, 'milk', '2027-01-01'), 'eggs', '2027-01-09');
    t = setTarget(t, '2027-01-09', now, LONDON);
    t = tick(t, 'milk', now);
    const partial = startAgain(t, shopping, now);
    expect(partial.entries).toEqual({ eggs: { itemId: 'eggs', status: 'todo', due: { on: '2027-01-09' } } });
    expect(partial.target).toBeDefined();
    const all = ['bread', 'eggs', 'tea'].reduce((x, id) => tick(x, id, now), t);
    expect(startAgain(all, shopping, now).target).toBeUndefined();
  });

  it('does nothing with no ticks, or on a list whose history matters', () => {
    expect(startAgain(start, shopping, now)).toBe(start);
    const t = tick(start, 'milk', now);
    expect(startAgain(t, { ...shopping, kind: 'record' }, now)).toBe(t);
    expect(leftLastTime(start, shopping)).toEqual([]);
  });
});

describe('untickInPlace', () => {
  it('puts the item back where it was', () => {
    const t = tick(start, 'bread', at('2027-01-01T12:00:00Z'));
    expect(untickInPlace(t, shopping, 'bread').queue).toEqual(['milk', 'bread', 'eggs', 'tea']);
    expect(untickInPlace(t, shopping, 'milk')).toBe(t);
  });
});
