import { createTracker, setNote, tick, toViews, untick } from '../../tracker';
import type { Collection } from '../../types';
import { clearDue, clearTarget, nextDueChange, setDue, setTarget, upcoming } from '../due';

// Dates are off as the app ships; this is how they work when they are on.
jest.mock('@/config/flags', () => ({
  flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true },
}));

const LONDON = 'Europe/London';
const now = new Date('2026-12-28T12:00:00Z');

const make = (id: string, count = 4): Collection => ({
  id,
  title: `List ${id}`,
  kind: 'queue',
  formId: 'plain',
  ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  items: Array.from({ length: count }, (_, i) => ({ id: `${id}${i}`, title: `Film ${id}${i}` })),
});
const a = make('a');
const b = make('b');
const start = createTracker(a);

describe('setDue and clearDue', () => {
  it('sets, changes and clears a date without disturbing the note', () => {
    let t = setDue(setNote(start, 'a0', 'hello'), 'a0', '2027-01-02');
    expect(t.entries.a0).toEqual({ itemId: 'a0', status: 'todo', note: 'hello', due: { on: '2027-01-02' } });
    t = setDue(t, 'a0', { on: '2027-01-03', at: '14:00' });
    expect(t.entries.a0.due).toEqual({ on: '2027-01-03', at: '14:00' });
    expect(setDue(t, 'a0', { on: '2027-01-03', at: '14:00' })).toBe(t);
    t = clearDue(t, 'a0');
    expect(t.entries.a0).toEqual({ itemId: 'a0', status: 'todo', note: 'hello' });
    expect(clearDue(t, 'a0')).toBe(t);
  });

  it('refuses an impossible date and drops an impossible time', () => {
    expect(setDue(start, 'a0', '2027-02-30')).toBe(start);
    expect(setDue(start, 'a0', { on: '2027-02-01', at: '25:00' }).entries.a0.due).toEqual({ on: '2027-02-01' });
  });

  it('survives a tick being undone', () => {
    const t = setDue(start, 'a0', '2027-01-02');
    expect(untick(tick(t, 'a0', now), 'a0').entries.a0.due).toEqual({ on: '2027-01-02' });
  });

  it('shows on to-do views, judged only when a clock is given', () => {
    const t = tick(setDue(setDue(start, 'a0', { on: '2026-12-28', at: '18:00' }), 'a1', '2026-12-01'), 'a1', now);
    const [first] = toViews(a, t, { now, tz: LONDON });
    expect(first).toMatchObject({ id: 'a0', dueOn: '2026-12-28', dueAt: '18:00', due: 'today' });
    expect(toViews(a, t)[0].due).toBeUndefined();
    const done = toViews(a, t, { now, tz: LONDON }).find((view) => view.id === 'a1')!;
    expect([done.dueOn, done.due]).toEqual([undefined, undefined]);
  });
});

describe('setTarget and clearTarget', () => {
  it('records the local day it was set and starts afresh when changed', () => {
    const lateEvening = new Date('2026-07-01T23:30:00Z');
    const t = setTarget(start, '2026-12-31', lateEvening, LONDON);
    expect(t.target).toEqual({ finishBy: '2026-12-31', setOn: '2026-07-02' });
    expect(setTarget(t, '2026-12-31', now, LONDON)).toBe(t);
    expect(setTarget(t, '2027-06-30', now, LONDON).target).toEqual({ finishBy: '2027-06-30', setOn: '2026-12-28' });
    expect(clearTarget(t)).toEqual(start);
    expect(clearTarget(start)).toBe(start);
  });

  it('refuses a day already gone but accepts today', () => {
    expect(setTarget(start, '2026-12-27', now, LONDON)).toBe(start);
    expect(setTarget(start, '2026-12-28', now, LONDON).target?.finishBy).toBe('2026-12-28');
  });
});

describe('nextDueChange', () => {
  it('is null without dates, else the next midnight or timed item', () => {
    expect(nextDueChange(start, now, LONDON)).toBeNull();
    const t = setDue(start, 'a0', '2027-03-01');
    expect(nextDueChange(t, now, LONDON)?.toISOString()).toBe('2026-12-29T00:00:00.000Z');
    const timed = setDue(t, 'a1', { on: '2026-12-28', at: '15:00' });
    expect(nextDueChange(timed, now, LONDON)?.toISOString()).toBe('2026-12-28T15:00:00.000Z');
    expect(nextDueChange(tick(timed, 'a1', now), now, LONDON)?.toISOString()).toBe('2026-12-29T00:00:00.000Z');
  });
});

describe('upcoming', () => {
  it('groups and sorts what is due across lists, targets included', () => {
    let one = setDue(start, 'a0', '2027-02-01');
    one = setDue(one, 'a1', { on: '2026-12-28', at: '18:00' });
    one = tick(setDue(one, 'a2', '2026-12-29'), 'a2', now);
    let two = setDue(createTracker(b), 'b0', '2026-12-28');
    two = setDue(two, 'b1', '2026-12-20');
    two = setDue(two, 'gone', '2026-12-20');
    two = setTarget(two, '2027-01-03', now, LONDON);

    const result = upcoming({ a: one, b: two }, [a, b, make('c')], now, LONDON);
    expect(result.overdue.map((e) => e.itemId)).toEqual(['b1']);
    expect(result.today.map((e) => e.itemId)).toEqual(['b0', 'a1']);
    expect(result.thisWeek).toEqual([
      { kind: 'target', collectionId: 'b', listTitle: 'List b', title: 'List b', on: '2027-01-03', status: 'soon' },
    ]);
    expect(result.later.map((e) => [e.itemId, e.title])).toEqual([['a0', 'Film a0']]);
    expect(result.total).toBe(5);
  });

  it('leaves out the target of a finished list', () => {
    const tiny = make('t', 1);
    const t = tick(setTarget(createTracker(tiny), '2027-01-03', now, LONDON), 't0', now);
    expect(upcoming({ t }, [tiny], now, LONDON).total).toBe(0);
  });
});
