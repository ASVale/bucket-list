import { createTracker, toViews, type Collection, type ItemView } from '@/core';
import { collection, seed } from '@/data/sample/recipes';

import { cookingTime, dietMark, dishFit, dueNote, ems, fitLettering, handOf, rowHeight, specialLine, writeMenu } from '../hand';
import { layoutBoard } from '../layout';

const views = (from: Collection, withSeed = {}) => toViews(from, createTracker(from, withSeed));
const dish = (over: Partial<ItemView> = {}): ItemView => ({ id: 'a', title: 'Fish pie', status: 'todo', ...over });

describe('cookingTime', () => {
  it.each([[25, '25 min'], [60, '1 hr'], [90, '1½ hr'], [75, '1¼ hr'], [100, '1 hr 40'], ['45', '45 min']])(
    'writes %s as %s', (minutes, said) => expect(cookingTime(minutes)).toBe(said),
  );
  it.each([undefined, '', 0, -5, 'ages'])('says nothing about %s', (minutes) => expect(cookingTime(minutes)).toBe(''));
});

describe('fitLettering', () => {
  const caps = [56, 44, 31];
  it.each(['Shakshuka', 'Salt and pepper squid', 'The Extraordinarily Long-Named Place That Nobody Could Fit On A Label'])(
    'fits "%s" and loses no words',
    (title) => {
      for (const width of [230, 300, 340]) {
        const text = fitLettering(title, width, caps);
        expect(text.lines.join(' ')).toBe(title);
        text.lines.forEach((line) => expect(ems(line) * text.size).toBeLessThanOrEqual(width));
      }
    },
  );
  it('keeps a short title on one line at full size', () => {
    expect(fitLettering('Dal', 300, caps)).toMatchObject({ lines: ['Dal'], size: 56 });
  });
  it('copes with an empty title', () => expect(fitLettering('', 300, caps).lines).toEqual(['']));
});

describe('what a dish says', () => {
  it('uses only the facts it has', () => {
    expect(specialLine(dish({ group: 'Mains', facts: { minutes: 75 } }), collection)).toBe('Mains · 1¼ hr');
    expect(specialLine(dish(), collection)).toBe('never cooked before');
  });
  it('asks again about one already cooked', () => {
    expect(specialLine(dish({ status: 'done', doneAt: '2026-03-14T12:00:00.000Z' }), collection)).toBe('Cooked 14 Mar · again?');
    expect(specialLine(dish({ status: 'done' }), collection)).toBe('Cooked · again?');
  });
  it('marks diets and due dates', () => {
    expect(dietMark(dish({ tags: ['vegan', 'veggie'] }))).toBe('(ve)');
    expect(dietMark(dish())).toBe('');
    expect(dueNote(dish({ dueOn: '2026-12-29', due: 'today' }))).toBe('for today');
    expect(dueNote(dish())).toBe('');
  });
  it('is always written the same way', () => expect(handOf('fish-pie')).toEqual(handOf('fish-pie')));
});

describe('writeMenu', () => {
  it('keeps the courses in order and marks one dish as up next', () => {
    const items = views(collection, seed);
    const todo = items.filter((item) => item.status === 'todo');
    const done = items.filter((item) => item.status === 'done');
    const rows = writeMenu(todo.slice(1), done, collection, todo.length, 5);
    expect(rows.flatMap((row) => (row.kind === 'course' ? [row.title] : []))).toEqual(['Starters', 'Mains', 'Puddings']);
    expect(rows.filter((row) => row.kind === 'dish')).toHaveLength(todo.length - 1);
    expect(rows.filter((row) => row.kind === 'dish' && row.first)).toHaveLength(1);
    expect(rows.at(-1)).toMatchObject({ kind: 'more', count: done.length - 5 });
    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
  });
  it('puts dishes with no course last, under a plain heading', () => {
    const loose = dish({ id: 'x' });
    const mains = dish({ id: 'y', group: 'Mains' });
    const titles = (items: ItemView[]) =>
      writeMenu(items, [], { ...collection, items: [] }, 3, 5).flatMap((row) => (row.kind === 'course' ? [row.title] : []));
    expect(titles([loose, mains])).toEqual(['Mains', 'Also on the menu']);
    expect(titles([loose])).toEqual(['On the menu']);
  });
});

it.each([[320, 568, 20, 0], [393, 852, 59, 34], [440, 956, 62, 34], [520, 1100, 24, 20]])(
  'leaves room for the special and some menu at %d × %d',
  (width, height, top, bottom) => {
    const { slate, box, railH, ledgeH } = layoutBoard(width, height, { top, bottom });
    expect(railH + slate.h + ledgeH).toBe(height);
    expect(box.x + box.w).toBeLessThan(slate.w);
    expect(slate.h - box.h).toBeGreaterThan(150);
  },
);

describe('bigger words', () => {
  const long = dish({ title: 'Salt and pepper squid with chilli' });
  it('take a second line for a long dish, and its row is taller for it', () => {
    const [usual, bigger] = [1, 1.35].map((grown) => layoutBoard(393, 852, { top: 24, bottom: 20 }, grown));
    expect(dishFit(long, false, usual).text).not.toContain('\n');
    const two = dishFit(long, false, bigger);
    expect(two.text.split('\n')).toHaveLength(2);
    expect(two.size).toBeGreaterThanOrEqual(dishFit(long, false, usual).size);
    const row = { kind: 'dish', key: 'a', item: long, first: false } as const;
    expect(rowHeight(row, usual, false)).toBe(42);
    expect(rowHeight(row, bigger, false)).toBeGreaterThan(two.leading! * 2);
  });
});
