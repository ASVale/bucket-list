import { doneDaily, evaluateLists, makeList } from '../__fixtures__/lists';
import { CATALOGUE_SIZE, nextUp, progressToward, remainingText } from '../progress';

const films = makeList('films', 60, { wording: { done: 'watched', todo: 'to watch', noun: 'film' } });
const after = (count: number) => evaluateLists([[films, doneDaily(films, count, '2026-03-02')]]);

describe('progressToward', () => {
  it('says how many more to the next tier', () => {
    const step = progressToward(after(7), 'stub-collector')!;
    expect(step).toMatchObject({ tier: 1, name: 'Stub Collector I', value: 7, goal: 10, remaining: 3, fraction: 0.7, how: 'Watch 10 films.' });
    expect(remainingText(step)).toBe('3 more to go');
  });

  it('moves on to the next tier once one is earned', () => {
    expect(progressToward(after(12), 'stub-collector')).toMatchObject({ tier: 2, goal: 50, remaining: 38 });
  });

  it('is null when there is nothing further, or no such badge', () => {
    expect(progressToward(after(1), 'wet-ink')).toBeNull();
    expect(progressToward(after(1), 'nope')).toBeNull();
  });

  it('marks surprises, so they can be kept from the user', () => {
    expect(progressToward(after(1), 'midnight-oil')?.hidden).toBe(true);
  });

  it('measures a streak by the present run, not the best one', () => {
    // Eleven weeks in spring, then nothing until December.
    expect(after(60).streak).toMatchObject({ current: 0 });
    expect(progressToward(after(60), 'creature-of-habit')).toMatchObject({ tier: 2, value: 0, goal: 12 });
  });
});

describe('nextUp', () => {
  it('gives the nearest things first, and only as many as asked for', () => {
    const steps = nextUp(after(48), 5);
    expect(steps).toHaveLength(5);
    const fractions = steps.map(({ fraction }) => fraction);
    expect(fractions).toEqual([...fractions].sort((a, b) => b - a));
    expect(steps.map(({ refId }) => refId)).toEqual(expect.arrayContaining(['well-stamped', 'stub-collector']));
    expect(nextUp(after(48), 0)).toEqual([]);
  });

  it('never gives away a surprise or something already earned', () => {
    const steps = nextUp(after(48), 500);
    expect(steps.some(({ hidden }) => hidden)).toBe(false);
    expect(steps.every(({ remaining, fraction }) => remaining >= 1 && fraction < 1)).toBe(true);
    expect(steps.some(({ refId }) => refId === 'wet-ink')).toBe(false);
  });

  it('shows one entry for goals that count the same thing', () => {
    const ids = nextUp(after(48), 500).map(({ refId }) => refId);
    expect(ids).toContain('well-stamped');
    expect(ids).not.toContain('bulging-binder');
    expect(ids).not.toContain('the-thousandth-stamp');
  });

  it('offers awards and the next level too', () => {
    const steps = nextUp(after(48), 500);
    const level = steps.find(({ kind }) => kind === 'level')!;
    expect(remainingText(level)).toMatch(/^\d+ points to go$/);
    expect(steps.some(({ kind }) => kind === 'award')).toBe(true);
  });

  it('has something to say to someone brand new', () => {
    expect(nextUp(evaluateLists([]), 3)).toHaveLength(3);
  });
});

it('knows the size of the catalogue', () => {
  expect(CATALOGUE_SIZE.badges).toBe(evaluateLists([]).badges.length);
  expect(CATALOGUE_SIZE.awards).toBe(evaluateLists([]).awards.length);
});
