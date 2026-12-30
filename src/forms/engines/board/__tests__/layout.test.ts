import type { Item, ItemView } from '@/core';

import { buildSlots, pageFill, pageSizes, paginate, shuffleSequence } from '../layout';

const item = (id: string, group?: string): Item => ({ id, title: id.toUpperCase(), group });
const view = (source: Item, done = false): ItemView => ({
  ...source,
  status: done ? 'done' : 'todo',
});

const set = [item('a', 'One'), item('b', 'One'), item('c'), item('d', 'Two'), item('e', 'One')];

describe('buildSlots', () => {
  it('keeps the printed order whatever order the items arrive in', () => {
    const shuffled = [view(set[3]), view(set[1]), view(set[4], true), view(set[0], true), view(set[2])];
    const { slots } = buildSlots({ items: set }, shuffled, 'd');
    expect(slots.map((slot) => slot.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(slots.map((slot) => slot.position)).toEqual([1, 2, 3, 4, 5]);
    expect(slots.filter((slot) => slot.got).map((slot) => slot.id)).toEqual(['a', 'e']);
    expect(slots.filter((slot) => slot.isNext).map((slot) => slot.id)).toEqual(['d']);
  });

  it('puts added items after the set, in an order that ticking does not change', () => {
    const base = set.map((entry) => view(entry));
    const before = [...base, view(item('custom-m2')), view(item('custom-m1'))];
    const after = [...base, view(item('custom-m2')), view(item('custom-m1'), true)];
    const order = (items: ItemView[]) =>
      buildSlots({ items: set }, items, null).slots.map((slot) => slot.id);
    expect(order(before)).toEqual(['a', 'b', 'c', 'd', 'e', 'custom-m1', 'custom-m2']);
    expect(order(after)).toEqual(order(before));
    const { slots } = buildSlots({ items: set }, before, null);
    expect(slots.map((slot) => slot.isExtra)).toEqual([false, false, false, false, false, true, true]);
  });

  it('leaves out set items the host did not send', () => {
    const { slots } = buildSlots({ items: set }, [view(set[1])], null);
    expect(slots.map((slot) => slot.id)).toEqual(['b']);
  });

  it('groups in first-seen order with one unnamed section and its own counts', () => {
    const items = set.map((entry) => view(entry, entry.id === 'a' || entry.id === 'c'));
    const { sections, slots } = buildSlots({ items: set }, items, null);
    expect(sections.map((s) => [s.title, s.got, s.total, s.complete])).toEqual([
      ['One', 1, 3, false],
      [null, 1, 1, true],
      ['Two', 0, 1, false],
    ]);
    expect(slots.map((slot) => slot.sectionIndex)).toEqual([0, 0, 1, 2, 0]);
  });

  it('copes with nothing at all', () => {
    expect(buildSlots({ items: [] }, [], null)).toEqual({ slots: [], sections: [] });
  });
});

describe('pageSizes', () => {
  it('fills pages in order', () => {
    expect(pageSizes(45, { pageSize: 20 })).toEqual([20, 20, 5]);
    expect(pageSizes(20, { pageSize: 20 })).toEqual([20]);
    expect(pageSizes(0, { pageSize: 20 })).toEqual([]);
  });

  it('moves whole rows over rather than strand a few slots', () => {
    expect(pageSizes(20, { pageSize: 16, columns: 4, minOnPage: 8 })).toEqual([12, 8]);
    expect(pageSizes(17, { pageSize: 16, columns: 4, minOnPage: 8 })).toEqual([12, 5]);
    expect(pageSizes(33, { pageSize: 16, columns: 4, minOnPage: 8 })).toEqual([16, 12, 5]);
  });

  it('never loses a slot and never overfills a page', () => {
    for (let total = 1; total <= 120; total++) {
      for (const pageSize of [8, 12, 16, 20, 24]) {
        const sizes = pageSizes(total, { pageSize, columns: 4, minOnPage: 8 });
        expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(total);
        expect(Math.max(...sizes)).toBeLessThanOrEqual(pageSize);
        expect(Math.min(...sizes)).toBeGreaterThan(0);
      }
    }
  });
});

describe('paginate', () => {
  it('gives every page its section, number, part and total', () => {
    const many = Array.from({ length: 7 }, (_, i) => item(`x${i}`, i < 5 ? 'Long' : 'Short'));
    const { sections } = buildSlots({ items: many }, many.map((entry, i) => view(entry, i < 3)), null);
    const pages = paginate(sections, { pageSize: 4 });
    expect(
      pages.map((p) => [p.section.title, p.number, p.of, p.part, p.parts, p.slots.length, p.got]),
    ).toEqual([
      ['Long', 1, 3, 1, 2, 4, 3],
      ['Long', 2, 3, 2, 2, 1, 0],
      ['Short', 3, 3, 1, 1, 2, 0],
    ]);
  });
});

describe('pageFill', () => {
  it('scores page sizes by how little they waste', () => {
    expect(pageFill([20, 24, 24, 24], 24)).toBeCloseTo(92 / 96);
    expect(pageFill([20, 24, 24, 24], 20)).toBeCloseTo(92 / 140);
    expect(pageFill([], 20)).toBe(0);
  });
});

describe('shuffleSequence', () => {
  const { slots } = buildSlots({ items: set }, set.map((entry) => view(entry)), null);

  it('ends on the pick and never repeats itself step to step', () => {
    for (let run = 0; run < 50; run++) {
      const sequence = shuffleSequence(slots, slots[2], 9);
      expect(sequence).toHaveLength(9);
      expect(sequence[8].id).toBe('c');
      sequence.slice(1).forEach((slot, i) => expect(slot.id).not.toBe(sequence[i].id));
    }
  });

  it('has nothing to shuffle through when there is one candidate', () => {
    expect(shuffleSequence([slots[2]], slots[2], 7).map((slot) => slot.id)).toEqual(['c']);
    expect(shuffleSequence(slots.slice(0, 2), slots[0], 7).map((slot) => slot.id)).toEqual(['b', 'a']);
  });
});
