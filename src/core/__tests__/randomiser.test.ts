import { candidatesFor, pick, type PickOptions } from '../randomiser';
import type { ItemId, ItemView } from '../types';

function view(id: string, status: 'todo' | 'done' = 'todo'): ItemView {
  return { id, title: id.toUpperCase(), status };
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const views: readonly ItemView[] = Object.freeze([
  view('a'),
  view('b'),
  view('c', 'done'),
  view('d'),
  view('e', 'done'),
]);
const ids = (list: readonly ItemView[]) => list.map((v) => v.id);

describe('with a shortlist', () => {
  const few = views.map((view) => (view.status === 'todo' ? view : { ...view }));
  const first = few.find(({ status }) => status === 'todo')!;
  const some = few.map((view) => (view === first ? { ...view, shortlisted: true as const } : view));
  const undone = ids(few.filter(({ status }) => status === 'todo'));

  it('draws from it, and from everything to do when it is empty or none of it qualifies', () => {
    expect(ids(candidatesFor(some))).toEqual([first.id]);
    expect(ids(candidatesFor(few))).toEqual(undone);
    expect(ids(candidatesFor(some, { filter: ({ id }) => id !== first.id }))).toEqual(undone.filter((id) => id !== first.id));
  });

  it('can be asked for anything not done, with none twice until all have come up', () => {
    let seen: string[] = [];
    const came = undone.map(() => {
      const result = pick(some, { pool: 'undone', seen });
      seen = result.seen;
      return result.item!.id;
    });
    expect([...came].sort()).toEqual([...undone].sort());
    expect(pick(some, { pool: 'undone', seen }).wrapped).toBe(true);
  });
});

describe('candidatesFor', () => {
  it('defaults to the to-do pool', () => {
    expect(ids(candidatesFor(views))).toEqual(['a', 'b', 'd']);
  });

  it('offers only done items for the done pool', () => {
    expect(ids(candidatesFor(views, { pool: 'done' }))).toEqual(['c', 'e']);
  });

  it('offers everything for the both pool', () => {
    expect(ids(candidatesFor(views, { pool: 'both' }))).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('applies the extra filter on top of the pool', () => {
    expect(ids(candidatesFor(views, { filter: (v) => v.id !== 'b' }))).toEqual(['a', 'd']);
  });
});

describe('pick', () => {
  it.each<['todo' | 'done' | 'both', string[]]>([
    ['todo', ['a', 'b', 'd']],
    ['done', ['c', 'e']],
    ['both', ['a', 'b', 'c', 'd', 'e']],
  ])('only picks from the %s pool', (pool, allowed) => {
    for (const r of [0, 0.3, 0.6, 0.999999]) {
      const result = pick(views, { pool, rng: () => r });
      expect(allowed).toContain(result.item?.id);
      expect(result.candidates).toBe(allowed.length);
    }
  });

  it('respects the filter', () => {
    const result = pick(views, { filter: (v) => v.id === 'd', rng: () => 0 });
    expect(result.item?.id).toBe('d');
    expect(result.candidates).toBe(1);
  });

  it('returns a null item and zero candidates when nothing matches', () => {
    const result = pick(views, { filter: () => false, seen: ['a'] });
    expect(result).toEqual({ item: null, candidates: 0, seen: [], wrapped: false });
  });

  it('returns a null item for an empty list', () => {
    expect(pick([]).item).toBeNull();
  });

  it.each([1, 2, 7, 99, 12345])(
    'offers every candidate exactly once per cycle and never back-to-back across a wrap (seed %i)',
    (seed) => {
      const list = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => view(id));
      const rng = seeded(seed);
      let seen: ItemId[] = [];
      let previousLast: ItemId | undefined;
      for (let cycle = 0; cycle < 10; cycle++) {
        const offered: ItemId[] = [];
        for (let roll = 0; roll < list.length; roll++) {
          const result = pick(list, { seen, rng });
          expect(result.wrapped).toBe(cycle > 0 && roll === 0);
          offered.push(result.item!.id);
          seen = result.seen;
        }
        expect([...offered].sort()).toEqual(ids(list));
        expect(offered[0]).not.toBe(previousLast);
        previousLast = offered[offered.length - 1];
      }
    },
  );

  it.each([0, 0.999999])('does not repeat the last item first after a wrap when rng is %p', (r) => {
    const list = [view('a'), view('b')];
    const options: PickOptions = { rng: () => r };
    const first = pick(list, options);
    const second = pick(list, { ...options, seen: first.seen });
    const third = pick(list, { ...options, seen: second.seen });
    expect(third.wrapped).toBe(true);
    expect(third.item!.id).not.toBe(second.item!.id);
    expect(third.seen).toEqual([third.item!.id]);
  });

  it('keeps returning the only candidate', () => {
    let seen: ItemId[] = [];
    for (let i = 0; i < 4; i++) {
      const result = pick([view('solo')], { seen });
      expect(result.item?.id).toBe('solo');
      expect(result.wrapped).toBe(i > 0);
      seen = result.seen;
    }
  });

  it('drops seen ids that are no longer candidates', () => {
    const result = pick(views, { seen: ['c', 'gone', 'a'], rng: () => 0 });
    expect(result.seen).toEqual(['a', result.item!.id]);
    expect(result.wrapped).toBe(false);
  });

  it('accepts any iterable as seen', () => {
    const result = pick(views, { seen: new Set(['a', 'b']), rng: () => 0 });
    expect(result.item?.id).toBe('d');
  });

  it.each([0, 0.999999])('returns a real item when rng returns %p', (r) => {
    for (let n = 1; n <= 30; n++) {
      const list = Array.from({ length: n }, (_, i) => view(`i${i}`));
      const result = pick(list, { rng: () => r });
      expect(result.item).toBe(list[r === 0 ? 0 : n - 1]);
    }
  });

  it('does not mutate the views or the seen array', () => {
    const list = Object.freeze([Object.freeze(view('a')), Object.freeze(view('b'))]);
    const seen = Object.freeze(['a', 'b']) as readonly ItemId[];
    expect(() => pick(list, { seen })).not.toThrow();
    expect(ids(list)).toEqual(['a', 'b']);
    expect(seen).toEqual(['a', 'b']);
  });
});
