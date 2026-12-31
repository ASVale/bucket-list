import { act, renderHook } from '@testing-library/react-native';

import type { Collection, ItemView } from '@/core';

import type { ListFormProps } from '../../../contract';
import { useRows, windowRows } from '..';

const collection: Collection = {
  id: 'c',
  title: 'Countries',
  kind: 'set',
  formId: 'departure-board',
  ranked: true,
  wording: { done: 'been', todo: 'to visit', noun: 'country' },
  items: [],
};

const todoItem = (id: string): ItemView => ({ id, title: id, status: 'todo' });
const doneItem = (id: string): ItemView => ({
  id,
  title: id,
  status: 'done',
  doneAt: '2026-03-14T11:00:00.000Z',
});

function propsOf(items: ItemView[], picks: (string | null)[] = []) {
  const queue = [...picks];
  const actions = {
    tick: jest.fn(),
    untick: jest.fn(),
    openItem: jest.fn(),
    pick: jest.fn(() => {
      const id = queue.shift();
      return items.find((item) => item.id === id) ?? null;
    }),
    makeNext: jest.fn(),
    shortlist: jest.fn(),
    unshortlist: jest.fn(),
    add: jest.fn(), flip: jest.fn(),
    back: jest.fn(),
  };
  return { ...withItems(items), actions } satisfies ListFormProps;
}

function withItems(items: ItemView[]): Omit<ListFormProps, 'actions'> {
  const todo = items.filter((item) => item.status === 'todo');
  const done = items.filter((item) => item.status === 'done');
  return {
    collection,
    items,
    todo,
    shortlist: todo,
    rest: [],
    done,
    next: todo[0] ?? null,
    stats: {
      total: items.length,
      done: done.length,
      todo: todo.length,
      percent: items.length ? Math.round((done.length / items.length) * 100) : 0,
    },
  };
}

const three = [todoItem('japan'), todoItem('peru'), doneItem('norway')];

describe('windowRows', () => {
  test('shows everything when there is room', () => {
    expect(windowRows(3, 2, 10)).toEqual({ todo: 3, done: 2, hiddenTodo: 0, hiddenDone: 0 });
  });

  test('keeps the promised done rows when the to-do list is long', () => {
    expect(windowRows(161, 34, 12, 2)).toEqual({
      todo: 10,
      done: 2,
      hiddenTodo: 151,
      hiddenDone: 32,
    });
  });

  test('gives rows the to-do section does not need to the done section', () => {
    expect(windowRows(1, 34, 8, 2)).toEqual({ todo: 1, done: 7, hiddenTodo: 0, hiddenDone: 27 });
    expect(windowRows(0, 34, 8)).toEqual({ todo: 0, done: 8, hiddenTodo: 0, hiddenDone: 26 });
  });

  test('copes with no room and nonsense sizes', () => {
    expect(windowRows(5, 5, 0)).toEqual({ todo: 0, done: 0, hiddenTodo: 5, hiddenDone: 5 });
    expect(windowRows(5, 5, -3).todo).toBe(0);
    expect(windowRows(5, 5, Number.NaN).done).toBe(0);
  });
});

describe('useRows sections', () => {
  test('labels the top of the queue next, the rest queued and landed rows done', async () => {
    const { result } = await renderHook(() => useRows(propsOf(three)));
    expect(result.current.todo.rows.map((row) => [row.id, row.status, row.position])).toEqual([
      ['japan', 'next', 1],
      ['peru', 'queued', 2],
    ]);
    expect(result.current.done.rows.map((row) => [row.id, row.status])).toEqual([
      ['norway', 'done'],
    ]);
    expect(result.current.todo.count).toBe(2);
    expect(result.current.done.count).toBe(1);
    expect(result.current.poolSizes).toEqual({ todo: 2, undone: 2, done: 1, both: 3 });
  });

  test('copes with an empty list', async () => {
    const { result } = await renderHook(() => useRows(propsOf([])));
    expect(result.current.todo.rows).toEqual([]);
    expect(result.current.window).toEqual({ todo: 0, done: 0, hiddenTodo: 0, hiddenDone: 0 });
  });

  test('windows to the visible rows asked for', async () => {
    const props = propsOf(three);
    const { result } = await renderHook(() => useRows(props, { visibleRows: 2 }));
    expect(result.current.window).toEqual({ todo: 1, done: 1, hiddenTodo: 1, hiddenDone: 0 });
  });
});

describe('useRows randomiser', () => {
  test('goes idle, shuffling, revealed, then accepts', async () => {
    const props = propsOf(three, ['peru']);
    const { result } = await renderHook(() => useRows(props));
    expect(result.current.pick.phase).toBe('idle');

    await act(() => void result.current.startPick());
    expect(props.actions.pick).toHaveBeenCalledWith('todo');
    expect(result.current.pick).toMatchObject({ phase: 'shuffling', pool: 'todo', roll: 1 });

    // Nothing can be accepted before it has been shown.
    await act(() => void result.current.acceptPick());
    expect(props.actions.makeNext).not.toHaveBeenCalled();

    await act(() => result.current.revealPick());
    expect(result.current.pick.phase).toBe('revealed');
    await act(() => void result.current.acceptPick());
    expect(props.actions.makeNext).toHaveBeenCalledWith('peru');
    expect(result.current.pick.phase).toBe('idle');
  });

  test('rerolls from the same pool and counts the rolls', async () => {
    const props = propsOf(three, ['norway', 'japan']);
    const { result } = await renderHook(() => useRows(props));
    await act(() => void result.current.startPick('both'));
    await act(() => result.current.revealPick());
    await act(() => void result.current.rerollPick());
    expect(props.actions.pick).toHaveBeenLastCalledWith('both');
    expect(result.current.pick).toMatchObject({
      phase: 'shuffling',
      roll: 2,
      item: { id: 'japan' },
    });
  });

  test('stays idle when the pool has nothing to offer', async () => {
    const props = propsOf(three, [null]);
    const { result } = await renderHook(() => useRows(props));
    let picked: ItemView | null = three[0];
    await act(() => {
      picked = result.current.startPick('todo');
    });
    expect(picked).toBeNull();
    expect(result.current.pick.phase).toBe('idle');
  });

  test('goes back to idle when a reroll finds nothing', async () => {
    const props = propsOf(three, ['japan', null]);
    const { result } = await renderHook(() => useRows(props));
    await act(() => void result.current.startPick());
    await act(() => void result.current.rerollPick());
    expect(result.current.pick.phase).toBe('idle');
  });

  test('does not make a done item next', async () => {
    const props = propsOf(three, ['norway']);
    const { result } = await renderHook(() => useRows(props));
    await act(() => void result.current.startPick('done'));
    await act(() => result.current.revealPick());
    await act(() => void result.current.acceptPick());
    expect(props.actions.makeNext).not.toHaveBeenCalled();
    expect(result.current.pick.phase).toBe('revealed');
  });

  test('withdraws the offer when the item is ticked, and undo does not revive it', async () => {
    const props = propsOf(three, ['japan']);
    const { result, rerender } = await renderHook((next: ListFormProps) => useRows(next), {
      initialProps: props as ListFormProps,
    });
    await act(() => void result.current.startPick());
    await act(() => result.current.revealPick());

    const ticked = [todoItem('peru'), doneItem('japan'), doneItem('norway')];
    await rerender({ ...withItems(ticked), actions: props.actions });
    expect(result.current.pick.phase).toBe('idle');

    await rerender(props);
    expect(result.current.pick.phase).toBe('idle');
  });

  test('keeps an offer from "both" when it is ticked, showing it as done', async () => {
    const props = propsOf(three, ['japan']);
    const { result, rerender } = await renderHook((next: ListFormProps) => useRows(next), {
      initialProps: props as ListFormProps,
    });
    await act(() => void result.current.startPick('both'));
    await act(() => result.current.revealPick());
    await rerender({
      ...withItems([todoItem('peru'), doneItem('japan'), doneItem('norway')]),
      actions: props.actions,
    });
    expect(result.current.pick).toMatchObject({ phase: 'revealed', item: { status: 'done' } });
  });

  test('dismisses', async () => {
    const { result } = await renderHook(() => useRows(propsOf(three, ['peru'])));
    await act(() => void result.current.startPick());
    await act(() => result.current.dismissPick());
    expect(result.current.pick).toMatchObject({ phase: 'idle', item: null });
  });
});
