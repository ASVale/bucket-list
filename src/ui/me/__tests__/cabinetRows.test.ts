import { AWARDS, BADGES, LEVELS, nextUp } from '@/core/rewards';
import { doneDaily, evaluateLists, makeList } from '@/core/rewards/__fixtures__/lists';

import { cabinetRows, spoken, type Cell } from '../cabinetRows';

const films = makeList('films', 60, { wording: { done: 'watched', todo: 'to watch', noun: 'film' } });
const state = evaluateLists([[films, doneDaily(films, 12, '2026-03-02')]]);
const cells = (show: Parameters<typeof cabinetRows>[1], from = state): Cell[] =>
  cabinetRows(from, show, 4).flatMap((row) => (row.type === 'cells' ? row.cells : []));

it('has a place for everything', () => {
  expect(cells('all')).toHaveLength(BADGES.length + AWARDS.length + LEVELS.length);
});

it('never gives a surprise away', () => {
  const hidden = BADGES.filter((badge) => badge.hidden && state.badges.find(({ id }) => id === badge.id)?.tier === 0);
  expect(hidden.length).toBeGreaterThan(0);
  // What is shown, read out or put in an address: everything but the list key.
  const told = cells('all').map((cell) => JSON.stringify({ ...cell, key: '' }) + spoken(cell, state)).join('\n');
  for (const { id, name, how } of hidden) {
    expect(told).not.toContain(`"${id}"`);
    expect(told).not.toContain(name);
    expect(told).not.toContain(how);
  }
  expect(cells('started').some((cell) => cell.state === 'sealed')).toBe(false);
});

it('does not count out loud how many people took a list', () => {
  const popular = evaluateLists([[films, doneDaily(films, 12, '2026-03-02')]], { social: { savedByOthers: 47 } });
  for (const id of ['passed-around', 'standard-reference']) {
    for (const show of ['all', 'started'] as const) {
      const cell = cells(show, popular).find((one) => one.id === id)!;
      expect(cell.note + spoken(cell, popular)).not.toMatch(/\d+ of|47|100|500/);
    }
  }
  expect(nextUp(popular, 100).map(({ refId }) => refId)).not.toContain('passed-around');
});

it('filters by subject and by what is earned', () => {
  expect(cells('film').map(({ id }) => id)).toContain('stub-collector');
  expect(cells('film').every(({ kind }) => kind === 'badge')).toBe(true);
  expect(cells('earned').every((cell) => cell.state === 'earned')).toBe(true);
});

it('says so when there is nothing to show', () => {
  expect(cabinetRows(evaluateLists([]), 'started', 4).length).toBeGreaterThan(0);
});
