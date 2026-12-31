import { act, renderHook } from '@testing-library/react-native';

import type { Collection, ItemView, Status } from '@/core';

import type { ListFormProps } from '../../../contract';
import { shuffleSequence, stepDuration } from '../queue';
import { useQueue, type QueueOptions } from '../useQueue';

const view = (id: string, status: Status = 'todo'): ItemView => ({ id, title: id, status });

const collection: Collection = {
  id: 'c',
  title: 'C',
  kind: 'queue',
  formId: 'cinema-tickets',
  ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  items: [],
};

function makeProps(items: ItemView[], picks: (ItemView | null)[] = []): ListFormProps {
  const todo = items.filter((item) => item.status === 'todo');
  const done = items.filter((item) => item.status === 'done');
  const queue = [...picks];
  return {
    collection,
    items,
    todo,
    shortlist: todo,
    rest: [],
    done,
    next: todo[0] ?? null,
    stats: { total: items.length, done: done.length, todo: todo.length, percent: 0 },
    actions: {
      tick: jest.fn(),
      untick: jest.fn(),
      openItem: jest.fn(),
      pick: jest.fn(() => queue.shift() ?? null),
      makeNext: jest.fn(),
      shortlist: jest.fn(),
      unshortlist: jest.fn(),
      add: jest.fn(), flip: jest.fn(),
      back: jest.fn(),
    },
  };
}

const TIMING = { steps: 3, firstStepMs: 100, lastStepMs: 100 };
const [a, b, c] = [view('a'), view('b'), view('c')];
const seen = view('z', 'done');

function setup(props: ListFormProps, options: QueueOptions = TIMING) {
  return renderHook((current: ListFormProps) => useQueue(current, options), {
    initialProps: props,
  });
}

const advance = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('shuffleSequence', () => {
  it('never repeats back to back and never ends on the pick', () => {
    for (let round = 0; round < 50; round++) {
      const run = [...shuffleSequence([a, b, c], b, 9), b].map((item) => item.id);
      expect(run).toHaveLength(10);
      run.slice(1).forEach((id, index) => expect(id).not.toBe(run[index]));
    }
  });

  it('is empty when the pick is the only candidate', () => {
    expect(shuffleSequence([a], a, 9)).toEqual([]);
  });
});

describe('stepDuration', () => {
  it('slows from the first step to the last', () => {
    const timing = { steps: 5, firstStepMs: 50, lastStepMs: 250 };
    const run = [0, 1, 2, 3, 4].map((index) => stepDuration(index, 5, timing));
    expect(run[0]).toBe(50);
    expect(run[4]).toBe(250);
    expect([...run].sort((x, y) => x - y)).toEqual(run);
  });
});

describe('useQueue', () => {
  it('features the next item, with the rest in order and the pile behind', async () => {
    const { result } = await setup(makeProps([a, b, c, seen]));
    expect(result.current.featured?.id).toBe('a');
    expect(result.current.upcoming.map((item) => item.id)).toEqual(['b', 'c']);
    expect(result.current.pile.map((item) => item.id)).toEqual(['z']);
  });

  it('shuffles, keeps the result back, then reveals it', async () => {
    const onStep = jest.fn();
    const onReveal = jest.fn();
    const { result } = await setup(makeProps([a, b, c], [c]), { ...TIMING, onStep, onReveal });
    await act(async () => void result.current.startPick());
    expect(result.current.pick.phase).toBe('shuffling');
    expect(result.current.featured?.id).toBe('a');
    await advance(100);
    await advance(100);
    expect(result.current.pick).toMatchObject({ phase: 'shuffling', index: 2 });
    await advance(100);
    expect(result.current.pick.phase).toBe('revealed');
    expect(result.current.featured?.id).toBe('c');
    expect(result.current.upcoming.map((item) => item.id)).toEqual(['a', 'b']);
    expect(onStep).toHaveBeenCalledTimes(3);
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('stays idle when nothing qualifies', async () => {
    const { result } = await setup(makeProps([], [null]));
    await act(async () => void expect(result.current.startPick()).toBeNull());
    expect(result.current.pick.phase).toBe('idle');
    expect(result.current.featured).toBeNull();
  });

  it('reveals at once when there is only one candidate', async () => {
    const { result } = await setup(makeProps([a], [a]));
    await act(async () => void result.current.startPick());
    expect(result.current.pick.phase).toBe('revealed');
  });

  it('accepts, rerolls from the same pool and dismisses', async () => {
    const props = makeProps([a, b, c, seen], [b, seen, c]);
    const { result } = await setup(props, { steps: 0 });
    await act(async () => void result.current.startPick('both'));
    await act(async () => void result.current.rerollPick());
    expect(props.actions.pick).toHaveBeenLastCalledWith('both');
    // A done item cannot be made next.
    expect(result.current.featured?.id).toBe('z');
    await act(async () => void expect(result.current.acceptPick()).toBe(false));
    expect(props.actions.makeNext).not.toHaveBeenCalled();
    await act(async () => void result.current.rerollPick());
    await act(async () => void expect(result.current.acceptPick()).toBe(true));
    expect(props.actions.makeNext).toHaveBeenCalledWith('c');
    expect(result.current.pick.phase).toBe('idle');
    await act(async () => result.current.dismissPick());
    expect(result.current.featured?.id).toBe('a');
  });

  it('drops a pick that is ticked, undone or removed underneath it', async () => {
    const { result, rerender } = await setup(makeProps([a, b], [b]), { steps: 0 });
    await act(async () => void result.current.startPick());
    await rerender(makeProps([a, view('b', 'done')]));
    expect(result.current.pick.phase).toBe('idle');
    expect(result.current.featured?.id).toBe('a');
    // Undoing the tick must not bring the old pick back.
    await rerender(makeProps([a, b]));
    expect(result.current.pick.phase).toBe('idle');
  });

  it('survives the pick vanishing mid-shuffle', async () => {
    const { result, rerender } = await setup(makeProps([a, b, c], [c]));
    await act(async () => void result.current.startPick());
    await rerender(makeProps([a, b]));
    await advance(1000);
    expect(result.current.pick.phase).toBe('idle');
    expect(result.current.featured?.id).toBe('a');
  });

  it('holds the featured item through the tick animation and ticks once', async () => {
    const props = makeProps([a, b]);
    const { result, rerender } = await setup(props);
    await act(async () => void expect(result.current.beginTick()?.id).toBe('a'));
    // The queue is reordered while the animation runs.
    const reordered = { ...makeProps([b, a]), actions: props.actions };
    await rerender(reordered);
    expect(result.current.featured?.id).toBe('a');
    expect(result.current.beginTick()).toBeNull();
    await act(async () => {
      expect(result.current.tickFeatured()).toBe('a');
      expect(result.current.tickFeatured()).toBeNull();
    });
    expect(props.actions.tick).toHaveBeenCalledTimes(1);
  });

  it('does not tick a done pick', async () => {
    const props = makeProps([a, seen], [seen]);
    const { result } = await setup(props, { steps: 0 });
    await act(async () => void result.current.startPick('done'));
    expect(result.current.beginTick()).toBeNull();
    expect(result.current.tickFeatured()).toBeNull();
    expect(props.actions.tick).not.toHaveBeenCalled();
  });
});
