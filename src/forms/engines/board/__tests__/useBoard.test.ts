import { act, renderHook } from '@testing-library/react-native';

import type { Collection, ItemView, PickPool } from '@/core';
import type { ListFormProps } from '@/forms/contract';

import { useBoard, type BoardOptions } from '../useBoard';

const collection: Collection = {
  id: 'set',
  title: 'The set',
  kind: 'set',
  formId: 'sticker-album',
  ranked: true,
  wording: { done: 'got', todo: 'need', noun: 'thing' },
  items: ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({
    id,
    title: id,
    group: i < 4 ? 'First' : 'Second',
  })),
};

/** Props as the host would send them: to-do first, then done. */
function propsWith(done: string[], picks: (string | null)[] = [], removed: string[] = []) {
  const views: ItemView[] = collection.items
    .filter((item) => !removed.includes(item.id))
    .map((item) => ({ ...item, status: done.includes(item.id) ? 'done' : 'todo' }));
  const todo = views.filter((item) => item.status === 'todo');
  const finished = views.filter((item) => item.status === 'done');
  const items = [...todo, ...finished];
  const actions = {
    tick: jest.fn(),
    untick: jest.fn(),
    openItem: jest.fn(),
    pick: jest.fn((_pool?: PickPool) => {
      const id = picks.shift();
      return items.find((item) => item.id === id) ?? null;
    }),
    makeNext: jest.fn(),
    shortlist: jest.fn(),
    unshortlist: jest.fn(),
    add: jest.fn(), flip: jest.fn(),
    back: jest.fn(),
  };
  const props: ListFormProps = {
    collection,
    items,
    todo,
    shortlist: todo,
    rest: [],
    done: finished,
    next: todo[0] ?? null,
    stats: { total: 6, done: done.length, todo: 6 - done.length, percent: 0 },
    actions,
  };
  return { props, actions };
}

const OPTIONS: BoardOptions = { pageSize: 4, shuffleMs: 500, shuffleSteps: 4 };

const mount = (props: ListFormProps, options = OPTIONS) =>
  renderHook((current: ListFormProps) => useBoard(current, options), { initialProps: props });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('useBoard', () => {
  it('lays out slots, sections and pages, and finds things in them', async () => {
    const { result } = await mount(propsWith(['a', 'e']).props);
    const board = result.current;
    expect(board.slots.map((slot) => slot.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(board.pages.map((page) => page.section.title)).toEqual(['First', 'Second']);
    expect(board.nextSlot?.id).toBe('b');
    expect(board.pageOf('f')).toBe(1);
    expect(board.pageOf('nope')).toBe(-1);
    expect(board.slotOf('nope')).toBeNull();
  });

  it('can choose its page size from the sections', async () => {
    const choose = jest.fn((totals: number[]) => Math.min(...totals));
    const { result } = await mount(propsWith([]).props, { pageSize: choose });
    expect(choose).toHaveBeenCalledWith([4, 2]);
    expect(result.current.pageSize).toBe(2);
    expect(result.current.pages).toHaveLength(3);
  });

  it('shuffles, reveals, and makes the accepted pick next', async () => {
    const { props, actions } = propsWith(['a'], ['d']);
    const { result } = await mount(props);
    expect(result.current.pick.phase).toBe('idle');

    await act(async () => {
      expect(result.current.startPick()).toBe(true);
    });
    expect(actions.pick).toHaveBeenCalledWith('todo');
    expect(result.current.pick).toMatchObject({ phase: 'shuffling', roll: 1, canAccept: true });
    const { sequence } = result.current.pick;
    expect(sequence).toHaveLength(4);
    expect(sequence[3].id).toBe('d');
    expect(sequence.some((slot) => slot.got)).toBe(false);

    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(result.current.pick.phase).toBe('revealed');

    await act(async () => {
      expect(result.current.acceptPick()?.id).toBe('d');
    });
    expect(actions.makeNext).toHaveBeenCalledWith('d');
    expect(result.current.pick.phase).toBe('idle');
  });

  it('rerolls from the same pool and restarts the clock', async () => {
    const { props, actions } = propsWith(['a'], ['d', 'a']);
    const { result } = await mount(props);
    await act(async () => {
      result.current.startPick('both');
    });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await act(async () => {
      result.current.rerollPick();
    });
    expect(actions.pick).toHaveBeenLastCalledWith('both');
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(result.current.pick.phase).toBe('shuffling');
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    // 'a' is already got: it can be shown but not accepted.
    expect(result.current.pick).toMatchObject({ phase: 'revealed', roll: 2, canAccept: false });
    await act(async () => {
      expect(result.current.acceptPick()).toBeNull();
    });
    expect(actions.makeNext).not.toHaveBeenCalled();
    expect(result.current.pick.phase).toBe('revealed');
  });

  it('says so when there is nothing to pick', async () => {
    const { result } = await mount(propsWith(['a', 'b', 'c', 'd', 'e', 'f']).props);
    await act(async () => {
      expect(result.current.startPick()).toBe(false);
    });
    expect(result.current.pick).toMatchObject({ phase: 'idle', slot: null, nothingLeft: true });
    await act(async () => {
      result.current.dismissPick();
    });
    expect(result.current.pick.nothingLeft).toBe(false);
  });

  it('notices when the pick is ticked or removed underneath it', async () => {
    const { props } = propsWith([], ['c']);
    const { result, rerender } = await mount(props);
    await act(async () => {
      result.current.startPick();
      jest.advanceTimersByTime(500);
    });
    await rerender(propsWith(['c']).props);
    expect(result.current.pick).toMatchObject({ phase: 'revealed', canAccept: false });
    expect(result.current.pick.slot?.got).toBe(true);

    await rerender(propsWith([], [], ['c']).props);
    expect(result.current.pick).toMatchObject({ phase: 'idle', slot: null, canAccept: false });
  });

  it('dismissing mid-shuffle cancels the reveal', async () => {
    const { result } = await mount(propsWith([], ['c']).props);
    await act(async () => {
      result.current.startPick();
    });
    await act(async () => {
      result.current.dismissPick();
      jest.advanceTimersByTime(1000);
    });
    expect(result.current.pick.phase).toBe('idle');
  });
});
