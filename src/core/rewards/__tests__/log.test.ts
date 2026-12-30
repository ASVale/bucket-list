import { LONDON, logOf, ms, NOW } from '../__fixtures__/lists';
import { weekIndex, zoneOffset } from '../calendar';
import { cleanEvent, digestLog, emptyLog, emptySummary, foldLog, WELL_AHEAD_DAYS } from '../log';
import type { RewardEvent } from '../types';

const T = ms('2026-06-01T12:00:00Z');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const on = (itemId: string, at = T, collectionId = 'c') => ({ at, collectionId, itemId });
const tick = (itemId: string, at = T): RewardEvent => ({ type: 'ticked', ...on(itemId, at) });
const untick = (itemId: string, at = T): RewardEvent => ({ type: 'unticked', ...on(itemId, at) });
const digest = (...events: RewardEvent[]) => digestLog(logOf(...events), LONDON);

describe('digestLog', () => {
  it('gives nothing for an empty log', () => {
    expect(digestLog(emptyLog(), LONDON).summary).toEqual(emptySummary());
  });

  it('pays a thing once however often it is ticked and unticked', () => {
    const once = digest(tick('a'));
    const often = digest(tick('a'), untick('a'), tick('a', T + DAY), untick('a', T + DAY), tick('a', T + 2 * DAY));
    expect(often.summary.lists.c).toEqual(once.summary.lists.c);
    expect(often.ticks.get('c')?.get('a')).toMatchObject({ at: T, points: 10, standing: true });
  });

  it('takes points back on an untick', () => {
    expect(digest(tick('a'), tick('b'), untick('a')).summary.lists.c).toEqual({ ticks: 1, points: 10 });
  });

  it('pays less for the eleventh tick of a day, and in full again tomorrow', () => {
    const many = Array.from({ length: 12 }, (_, i) => tick(`i${i}`));
    expect(digest(...many).summary.lists.c.points).toBe(106);
    expect(digest(...many, tick('next', T + DAY)).summary.lists.c.points).toBe(116);
  });

  it('counts a repeated pick once a day and scores three a day', () => {
    const pick = (id: string, at = T): RewardEvent => ({ type: 'took-randomiser-pick', ...on(id, at) });
    const { summary, times } = digest(pick('a'), pick('a'), pick('b'), pick('c'), pick('d'), pick('a', T + DAY));
    expect(summary).toMatchObject({ picks: 5, picksScored: 4 });
    expect(times.picks).toHaveLength(5);
  });

  it('notices a pick that was then done, within two days and once', () => {
    const pick: RewardEvent = { type: 'took-randomiser-pick', ...on('a') };
    expect(digest(pick, tick('a', T + 47 * HOUR)).summary.picksKept).toBe(1);
    expect(digest(pick, tick('a', T + 49 * HOUR)).summary.picksKept).toBe(0);
    expect(digest(pick, tick('b')).summary.picksKept).toBe(0);
    expect(digest(pick, tick('a'), untick('a'), tick('a')).summary.picksKept).toBe(1);
  });

  it('credits a met date, and withdraws it if the tick is undone', () => {
    const met = (id: string, daysEarly: number): RewardEvent => ({ type: 'met-due-date', ...on(id), daysEarly });
    const all = digest(tick('a'), met('a', 0), tick('b'), met('b', WELL_AHEAD_DAYS));
    expect(all.summary).toMatchObject({ dueMet: 2, dueMetScored: 2, dueOnTheDay: 1, dueWellAhead: 1 });
    const undone = digest(tick('a'), met('a', 0), untick('a'));
    expect(undone.summary).toMatchObject({ dueMet: 0, dueMetScored: 0, dueOnTheDay: 0 });
    expect(undone.times['due-met']).toEqual([]);
  });

  it('counts a checklist once a day and pays nothing for its ticks', () => {
    const run = (at: number): RewardEvent => ({ type: 'completed-list', at, collectionId: 'shop', count: 5, repeat: true });
    const { summary } = digest({ ...tick('milk'), repeat: true } as RewardEvent, run(T), run(T + HOUR), run(T + DAY));
    expect(summary.checklistRuns).toBe(2);
    expect(summary.lists).toEqual({});
    expect(summary.weeks).toHaveLength(1);
  });

  it('remembers a finished list until something on it is unticked', () => {
    const finished: RewardEvent = { type: 'completed-list', at: T, collectionId: 'c', count: 30 };
    expect(digest(tick('a'), finished).summary.lists.c.finished).toBe(30);
    expect(digest(tick('a'), finished, untick('a')).summary.lists.c.finished).toBeUndefined();
    expect(digest({ ...finished, count: 1 }).summary.lists.c).toBeUndefined();
  });

  it('sees a perfect week at the third quest', () => {
    const quest = (questId: string): RewardEvent => ({ type: 'completed-quest', at: T, questId, week: 9 });
    const { summary, times } = digest(quest('1'), quest('2'), quest('3'));
    expect(summary.quests).toEqual({ 9: 3 });
    expect(times['perfect-weeks']).toEqual([T]);
  });

  it('lists only weeks with a tick that still stands', () => {
    const { summary } = digest(tick('a'), untick('a'), tick('b', T + 7 * DAY));
    expect(summary.weeks).toEqual([weekIndex(T + 7 * DAY, zoneOffset(LONDON))]);
  });

  it('does not change the log it reads', () => {
    const log = logOf(tick('a'));
    const copy = structuredClone(log);
    digestLog(log, LONDON);
    expect(log).toEqual(copy);
  });
});

describe('foldLog', () => {
  /** A year of varied, reproducible activity. */
  const history: RewardEvent[] = Array.from({ length: 1200 }, (_, i) => {
    const at = ms('2026-01-01T09:00:00Z') + i * 5 * HOUR;
    const item = on(`i${i}`, at, `c${i % 4}`);
    if (i % 11 === 0) return { type: 'took-randomiser-pick', ...item };
    if (i % 13 === 0) return { type: 'met-due-date', ...item, daysEarly: i % 40 };
    if (i % 17 === 0) return { type: 'completed-list', at, collectionId: 'shop', count: 9, repeat: true };
    if (i % 101 === 0) return { type: 'created-list', at, collectionId: item.collectionId };
    if (i % 97 === 0) return { type: 'completed-quest', at, questId: `q${i}`, week: 100 + (i % 5) };
    return { type: 'ticked', ...item };
  });

  it('leaves a short log exactly as it is', () => {
    const log = logOf(...history.slice(0, 100));
    expect(foldLog(log, NOW, LONDON)).toBe(log);
  });

  it('gives the same totals folded, folded again, or whole', () => {
    const whole = logOf(...history);
    const folded = foldLog(whole, NOW, LONDON, { keep: 300 });
    const twice = foldLog(folded, NOW, LONDON, { keep: 50 });
    expect(folded.events.length).toBeLessThan(310);
    expect(twice.events.length).toBeLessThan(60);
    const totals = digestLog(whole, LONDON).summary;
    expect(digestLog(folded, LONDON).summary).toEqual(totals);
    expect(digestLog(twice, LONDON).summary).toEqual(totals);
  });

  it('keeps the last fortnight whole, for the quests', () => {
    const recent = history.slice(0, 700).map((event, i) => ({ ...event, at: NOW.getTime() - (700 - i) * 60_000 }));
    expect(foldLog(logOf(...recent), NOW, LONDON, { keep: 100 }).events).toHaveLength(700);
  });

  it('never keeps more than the maximum, even from one day', () => {
    const today = Array.from({ length: 900 }, (_, i) => tick(`i${i}`, NOW.getTime() - 900 + i));
    const folded = foldLog(logOf(...today), NOW, LONDON, { keep: 100, max: 500 });
    expect(folded.events).toHaveLength(500);
    expect(folded.summary.lists.c.ticks).toBe(400);
  });

  it('keeps the summary small', () => {
    const { summary } = foldLog(logOf(...history), NOW, LONDON, { keep: 10 });
    expect(JSON.stringify(summary).length).toBeLessThan(1500);
  });
});

describe('cleanEvent', () => {
  it('passes sound events of every type', () => {
    const events: RewardEvent[] = [
      tick('a'), untick('a'),
      { type: 'rated', ...on('a') }, { type: 'noted', ...on('a') },
      { type: 'took-randomiser-pick', ...on('a') }, { type: 'added-item', ...on('a') },
      { type: 'completed-list', at: T, collectionId: 'c', count: 4, repeat: true },
      { type: 'reset-list', at: T, collectionId: 'c' }, { type: 'created-list', at: T, collectionId: 'c' },
      { type: 'saved-community-list', at: T, collectionId: 'c' }, { type: 'commented', at: T, collectionId: 'c' },
      { type: 'set-due-date', at: T, collectionId: 'c' }, { type: 'set-due-date', ...on('a') },
      { type: 'met-due-date', ...on('a'), daysEarly: 0 }, { type: 'made-friend', at: T },
      { type: 'completed-quest', at: T, questId: 'q', week: 1 },
    ];
    events.forEach((event) => expect(cleanEvent(event)).toEqual(event));
  });

  it('drops anything personal that was passed along', () => {
    const stray = { ...tick('a'), title: 'Secret', note: 'Private', username: 'sam' };
    expect(cleanEvent(stray)).toEqual(tick('a'));
    expect(cleanEvent({ type: 'made-friend', at: T, collectionId: 'c', name: 'Sam' })).toEqual({ type: 'made-friend', at: T });
  });

  it.each([
    null, 'ticked', {}, { type: 'opened-app', at: T }, { type: 'toString', at: T },
    { type: 'ticked', at: T }, { ...tick('a'), at: 'now' }, { ...tick('a'), at: NaN },
    { ...tick('a'), itemId: 'x'.repeat(101) }, { ...tick('a'), itemId: '' },
    { type: 'completed-list', at: T, collectionId: 'c' },
  ])('refuses %j', (event) => {
    expect(cleanEvent(event)).toBeNull();
  });
});
