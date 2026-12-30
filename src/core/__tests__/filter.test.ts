import { applyFilter, groupsOf, matches, sortViews, tagsOf } from '../filter';
import type { ItemView } from '../types';

const views: readonly ItemView[] = Object.freeze([
  { id: '1', title: 'Cheddar Gorge', status: 'todo', group: 'West', tags: ['walk', 'view'], rank: 1 },
  { id: '2', title: 'anfield', subtitle: 'Liverpool', status: 'done', group: 'North', tags: ['sport'], doneAt: '2025-03-01T00:00:00.000Z', score: 8 },
  { id: '3', title: 'Bath', status: 'todo', group: 'West', rank: 2, note: 'Bring Towel' },
  { id: '4', title: 'Durham', status: 'done', group: 'North', tags: ['view'], doneAt: '2026-01-01T00:00:00.000Z' },
  { id: '5', title: 'Ely', status: 'done', doneAt: '2024-01-01T00:00:00.000Z', score: 10 },
]);
const ids = (list: readonly ItemView[]) => list.map((v) => v.id);

describe('applyFilter', () => {
  it('keeps everything for an empty filter or status all', () => {
    expect(ids(applyFilter(views, {}))).toEqual(['1', '2', '3', '4', '5']);
    expect(ids(applyFilter(views, { status: 'all' }))).toEqual(['1', '2', '3', '4', '5']);
  });

  it('filters by status', () => {
    expect(ids(applyFilter(views, { status: 'todo' }))).toEqual(['1', '3']);
    expect(ids(applyFilter(views, { status: 'done' }))).toEqual(['2', '4', '5']);
  });

  it('matches the group exactly', () => {
    expect(ids(applyFilter(views, { group: 'West' }))).toEqual(['1', '3']);
    expect(ids(applyFilter(views, { group: 'west' }))).toEqual([]);
  });

  it('requires the item to carry the tag', () => {
    expect(ids(applyFilter(views, { tag: 'view' }))).toEqual(['1', '4']);
  });

  it.each([
    ['title', 'CHEDDAR', '1'],
    ['subtitle', 'liverP', '2'],
    ['note', 'towel', '3'],
  ])('matches the query against the %s ignoring case', (_field, query, id) => {
    expect(ids(applyFilter(views, { query }))).toEqual([id]);
  });

  it('ignores a whitespace-only query and trims padding', () => {
    expect(applyFilter(views, { query: '   ' })).toHaveLength(5);
    expect(ids(applyFilter(views, { query: '  bath ' }))).toEqual(['3']);
  });

  it('requires every part of a combined filter to match', () => {
    expect(ids(applyFilter(views, { status: 'done', group: 'North', tag: 'view', query: 'dur' }))).toEqual(['4']);
    expect(matches(views[3], { status: 'todo', group: 'North' })).toBe(false);
  });
});

describe('sortViews', () => {
  it('keeps the arriving order for rank', () => {
    const result = sortViews(views, 'rank');
    expect(result).toEqual(views);
    expect(result).not.toBe(views);
  });

  it('sorts by title ignoring case for az', () => {
    expect(ids(sortViews(views, 'az'))).toEqual(['2', '3', '1', '4', '5']);
  });

  it('puts done items most recent first, then to-do in queue order, for recent', () => {
    expect(ids(sortViews(views, 'recent'))).toEqual(['4', '2', '5', '1', '3']);
  });

  it('puts highest scores first, then unrated and to-do in input order, for score', () => {
    expect(ids(sortViews(views, 'score'))).toEqual(['5', '2', '1', '3', '4']);
  });

  it.each(['az', 'recent', 'score'] as const)('keeps input order between ties for %s', (key) => {
    const tie = (id: string): ItemView => ({ id, title: 'Same', status: 'done', doneAt: '2025-01-01T00:00:00.000Z', score: 5 });
    expect(ids(sortViews([tie('z'), tie('a'), tie('m')], key))).toEqual(['z', 'a', 'm']);
  });

  it('does not mutate its input', () => {
    for (const key of ['rank', 'az', 'recent', 'score'] as const) {
      expect(() => sortViews(views, key)).not.toThrow();
    }
    expect(ids(views)).toEqual(['1', '2', '3', '4', '5']);
  });
});

describe('due dates', () => {
  const dated: readonly ItemView[] = Object.freeze([
    { id: 'none', title: 'None', status: 'todo' },
    { id: 'later', title: 'Later', status: 'todo', dueOn: '2027-03-01', due: 'later' },
    { id: 'done', title: 'Done', status: 'done' },
    { id: 'timed', title: 'Timed', status: 'todo', dueOn: '2026-12-28', dueAt: '14:00', due: 'today' },
    { id: 'today', title: 'Today', status: 'todo', dueOn: '2026-12-28', due: 'today' },
    { id: 'late', title: 'Late', status: 'todo', dueOn: '2026-12-01', due: 'overdue' },
    { id: 'soon', title: 'Soon', status: 'todo', dueOn: '2026-12-30', due: 'soon' },
  ]);

  it('filters by how close the date is', () => {
    expect(ids(applyFilter(dated, { due: 'overdue' }))).toEqual(['late']);
    expect(ids(applyFilter(dated, { due: 'soon' }))).toEqual(['timed', 'today', 'soon']);
    expect(ids(applyFilter(dated, { due: 'soon', status: 'done' }))).toEqual([]);
  });

  it('sorts soonest first, all-day before timed, then undated, then done', () => {
    expect(ids(sortViews(dated, 'due'))).toEqual(['late', 'today', 'timed', 'soon', 'later', 'none', 'done']);
  });
});

describe('groupsOf and tagsOf', () => {
  it('lists distinct groups in first-seen order, skipping items without one', () => {
    expect(groupsOf(views)).toEqual(['West', 'North']);
  });

  it('lists distinct tags in first-seen order', () => {
    expect(tagsOf(views)).toEqual(['walk', 'view', 'sport']);
  });

  it('returns empty lists for no views', () => {
    expect(groupsOf([])).toEqual([]);
    expect(tagsOf([])).toEqual([]);
  });
});
