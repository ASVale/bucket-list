import { carried, inColumns, inEvenRows, nearBy, pull, putAt, reachOf, stopsFor, targetsOf, type Held, type Ids, type Place } from '../places';

const asGuessed = (_: string, otherwise: number) => otherwise;
const rows = inEvenRows({ across: 3, cell: { width: 100, height: 80 }, gap: 10, down: 20, k: 1 });
const films: Ids = { id: 'watch', titled: true, ids: ['a', 'b', 'c', 'd', 'e'] };
const food: Ids = { id: 'food', titled: true, ids: ['f', 'g'] };
const at = (x: number, y: number) => ({ pageX: x, pageY: y });

describe('where lists stand', () => {
  it('is in even rows, with a heading over each group', () => {
    const { lists, heads, height } = rows([films, food], asGuessed);
    expect([lists.a.x, lists.b.x, lists.c.x, lists.d.x]).toEqual([0, 110, 220, 0]);
    expect(lists.a.y).toBe(heads.watch + 23 + 18);
    expect(lists.d.y).toBe(lists.a.y + 100);
    expect(heads.food).toBeGreaterThan(lists.d.y + 80);
    expect(lists.f.y).toBeGreaterThan(heads.food);
    expect(height).toBeGreaterThan(lists.f.y + 80);
  });
  it('starts at the top where there is no heading, and is nothing at all for no lists', () => {
    expect(rows([{ id: 'all', titled: false, ids: ['a'] }], asGuessed).lists.a.y).toBe(0);
    expect(rows([], asGuessed).height).toBe(0);
  });
  it('gives a row the height of the tallest in it', () => {
    const { lists } = rows([films], (id, otherwise) => (id === 'b' ? 200 : otherwise));
    expect(lists.d.y).toBe(lists.b.y + 220);
    expect(lists.a.y).toBe(lists.b.y + 60);
  });
  it('is in columns taken in turn for errands, each as tall as it is', () => {
    const lay = inColumns({ columns: 2, width: 300, gap: 24, down: 20, guess: 250 });
    const { lists, height } = lay([{ id: 'pinned', titled: false, ids: ['a'] }, { id: 'errands', titled: false, ids: ['b', 'c', 'd'] }], (id, otherwise) => (id === 'a' ? 100 : otherwise));
    expect([lists.a, lists.b, lists.c, lists.d].map(({ x, y }) => [x, y])).toEqual([[0, 0], [324, 0], [0, 120], [324, 270]]);
    expect(height).toBe(540);
  });
});

describe('a list in the hand', () => {
  it('is put back among the others where it is wanted', () => {
    expect(putAt(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(putAt(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(putAt(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'b', 'c']);
  });

  const stops = stopsFor([films, food], 'watch', 'a', rows, asGuessed);
  const held = (over: Partial<Held> = {}): Held => ({ from: stops[0], finger: at(50, 50), scroll: 0, sides: [-14, 234], targets: targetsOf(stops), ...over });

  it('has one place to go for each in its own group, and none in another', () => {
    const { lists } = rows([films, food], asGuessed);
    expect(stops).toEqual(films.ids.map((id) => lists[id]));
  });
  it('goes to the nearest of them', () => {
    expect(carried(held(), at(50, 50), 0).place).toBe(0);
    expect(carried(held(), at(50 + 54, 50), 0).place).toBe(0);
    expect(carried(held(), at(50 + 56, 50), 0).place).toBe(1);
    expect(carried(held(), at(50, 50 + 100), 0).place).toBe(3);
    // In the room left over at the end of the last row, and far out of the group.
    expect(carried(held(), at(50 + 220, 50 + 100), 0).place).toBe(4);
    expect(carried(held(), at(50, 5000), 0).place).toBe(3);
  });
  it('goes with the page when that scrolls, and no further to the side than can be seen', () => {
    expect(carried(held(), at(50, 50), 100)).toEqual({ x: 0, y: stops[0].y + 100, place: 3 });
    expect(carried(held(), at(900, 50), 0).x).toBe(234);
    expect(carried(held(), at(-900, 50), 0).x).toBe(-14);
  });
  it('is not sent back and forth by one much taller than itself', () => {
    const lay = inColumns({ columns: 1, width: 300, gap: 0, down: 20, guess: 100 });
    const two = stopsFor([{ id: 'errands', titled: false, ids: ['small', 'tall'] }], 'errands', 'small', lay, (id, otherwise) => (id === 'tall' ? 400 : otherwise));
    expect(two.map(({ y }) => y)).toEqual([0, 420]);
    const places = [0, 100, 205, 215, 300, 420].map((y) => carried({ ...held(), from: { x: 0, y: 0 }, targets: targetsOf(two) }, at(50, 50 + y), 0).place);
    expect(places).toEqual([0, 0, 0, 1, 1, 1]);
  });
});

describe('the page scrolling by itself', () => {
  it('is only near its top and bottom, and faster the nearer', () => {
    expect(pull(400, 800)).toBe(0);
    expect(pull(60, 800)).toBeLessThan(0);
    expect(pull(10, 800)).toBeLessThan(pull(60, 800));
    expect(pull(790, 800)).toBeGreaterThan(pull(740, 800));
    expect(pull(3000, 800)).toBe(pull(800, 800));
  });
  it('stops when there is nowhere further for the list to go', () => {
    const place = (y: number): Place => ({ x: 0, y, width: 100, height: 80 });
    expect(reachOf([place(500), place(1500)], 600, 5000)).toEqual([410, 1070]);
    expect(reachOf([place(500), place(1500)], 600, 900)).toEqual([410, 900]);
    expect(reachOf([place(0), place(100)], 600, 5000)).toEqual([0, 0]);
  });
});

it('only draws what is near', () => {
  const { lists } = rows([films, food], asGuessed);
  expect([...nearBy(lists, 0, 100)]).toEqual(['a', 'b', 'c']);
  expect([...nearBy(lists, lists.f.y, 9999)]).toEqual(['f', 'g']);
});
