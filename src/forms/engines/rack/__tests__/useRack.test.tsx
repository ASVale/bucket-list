import { act, renderHook } from '@testing-library/react-native';

import { createTracker, makeNext, nextUp, statsOf, tick, toViews, type Collection } from '@/core';

import type { ListFormProps } from '../../../contract';
import { useRack } from '../useRack';

const collection: Collection = {
  id: 'c',
  title: 'C',
  kind: 'record',
  formId: 'water-vials',
  ranked: false,
  wording: { done: 'swum', todo: 'to swim', noun: 'water' },
  items: ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => ({
    id,
    title: id,
    facts: { tempC: 10 + index },
  })),
};
const start = createTracker(collection, {
  done: [
    { itemId: 'a', doneAt: '2026-01-02T00:00:00Z' },
    { itemId: 'b', doneAt: '2026-01-01T00:00:00Z' },
  ],
});

const actions: jest.Mocked<ListFormProps['actions']> = {
  tick: jest.fn(),
  untick: jest.fn(),
  openItem: jest.fn(),
  pick: jest.fn(),
  makeNext: jest.fn(),
  shortlist: jest.fn(),
  unshortlist: jest.fn(),
  add: jest.fn(), flip: jest.fn(),
  back: jest.fn(),
};
const propsFor = (tracker = start): ListFormProps => {
  const items = toViews(collection, tracker);
  return {
    collection,
    items,
    todo: items.filter((item) => item.status === 'todo'),
    shortlist: items.filter((item) => item.shortlisted),
    rest: items.filter((item) => item.status === 'todo' && !item.shortlisted),
    done: items.filter((item) => item.status === 'done'),
    next: nextUp(items),
    stats: statsOf(items),
    actions,
  };
};
const render = () =>
  renderHook((props: ListFormProps) => useRack(props, { perShelf: 4, factKey: 'tempC' }), {
    initialProps: propsFor(),
  });

beforeEach(() => jest.clearAllMocks());

describe('useRack', () => {
  it('stands the record in order and sums it up', async () => {
    const { result } = await render();
    expect(result.current.order.map((item) => item.id)).toEqual(['b', 'a', 'c', 'd', 'e', 'f']);
    expect(result.current.shelfCount).toBe(2);
    expect([result.current.shelfOf('f'), result.current.slotOf('f'), result.current.slotOf('?')]).toEqual([1, 5, -1]);
    expect(result.current.summary).toMatchObject({ min: 10, max: 11 });
    expect(result.current.move).toBeNull();
  });

  it('reports a tick as one move, with a new key each time', async () => {
    const { result, rerender } = await render();
    const ticked = tick(start, 'e', new Date('2026-02-01'));
    await rerender(propsFor(ticked));
    expect(result.current.move).toEqual({ key: 1, id: 'e', from: 4, to: 2, wasFilled: false, isFilled: true });
    await rerender(propsFor(ticked)); // fresh arrays, nothing moved
    expect(result.current.move?.key).toBe(1);
    await rerender(propsFor({ ...ticked, queue: makeNext(ticked.queue, 'f') }));
    expect(result.current.move).toMatchObject({ key: 2, id: 'f', from: 5, to: 3 });
  });

  it('shuffles, lands and makes the pick next', async () => {
    const { result } = await render();
    actions.pick.mockReturnValue(propsFor().items.find((item) => item.id === 'e')!);
    await act(async () => void result.current.startPick());
    expect(actions.pick).toHaveBeenCalledWith('todo');
    expect(result.current.pick).toMatchObject({ phase: 'shuffling', roll: 1 });
    expect(result.current.pick.path.at(-1)).toBe('e');
    expect(result.current.pick.path).not.toContain('a');
    await act(async () => result.current.landPick());
    expect(result.current.pick.phase).toBe('revealed');
    await act(async () => void result.current.rerollPick());
    expect(result.current.pick).toMatchObject({ phase: 'shuffling', roll: 2 });
    await act(async () => void result.current.acceptPick());
    expect(actions.makeNext).toHaveBeenCalledWith('e');
    expect(result.current.pick.phase).toBe('idle');
  });

  it('copes with nothing to pick, and does not queue something already done', async () => {
    const { result } = await render();
    actions.pick.mockReturnValue(null);
    await act(async () => void result.current.startPick('todo'));
    expect(result.current.pick).toMatchObject({ phase: 'idle', nothingToPick: true, item: null });
    actions.pick.mockReturnValue(propsFor().items.find((item) => item.id === 'a')!);
    await act(async () => void result.current.startPick('both'));
    let accepted = true;
    await act(async () => {
      accepted = result.current.acceptPick();
    });
    expect(accepted).toBe(false);
    expect(actions.makeNext).not.toHaveBeenCalled();
  });

  it('goes idle when the pick is ticked underneath it', async () => {
    const { result, rerender } = await render();
    actions.pick.mockReturnValue(propsFor().items.find((item) => item.id === 'c')!);
    await act(async () => void result.current.startPick());
    await rerender(propsFor(tick(start, 'c', new Date('2026-02-01'))));
    expect(result.current.pick).toMatchObject({ phase: 'idle', item: null });
  });
});
