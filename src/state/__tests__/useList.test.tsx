import { act, render, renderHook } from '@testing-library/react-native';
import { Text } from 'react-native';

import { dateIn } from '@/core';

import { useStore } from '../store';
import { useCollection, useCollections, useItem, useList, useListMeta, useUpcoming } from '../useList';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useStore.getState();
const make = (title: string) =>
  s().createList({
    title,
    kind: 'queue',
    formId: 'plain',
    ranked: true,
    wording: { done: 'done', todo: 'to do', noun: 'job' },
    items: ['one', 'two', 'three'],
  })!;

let a: string;
let b: string;
beforeEach(() => {
  s().eraseAll();
  // Only the lists made here: some sample lists come with dates of their own.
  s().order.forEach(s().deleteList);
  useStore.setState({ hydrated: true });
  a = make('A');
  b = make('B');
});

it('keeps the view of every item a change did not touch', async () => {
  const { result } = await renderHook(() => useList(a));
  const [one, two, three] = result.current!.items;
  await act(async () => s().setNote(a, two.id, 'ring first'));
  const after = result.current!.items;
  expect(after.map(({ id }) => id)).toEqual([one.id, two.id, three.id]);
  expect(after[0]).toBe(one);
  expect(after[2]).toBe(three);
  expect(after[1]).toMatchObject({ title: 'two', note: 'ring first' });
  // Taking the note off again takes the key off too.
  await act(async () => s().setNote(a, two.id, ''));
  expect(result.current!.items[1]).toEqual(two);
});

describe('what re-renders', () => {
  it('is only what a change concerns', async () => {
    const renders: Record<string, number> = {};
    const count = (name: string) => {
      renders[name] = (renders[name] ?? 0) + 1;
    };
    function List({ id, name }: { id: string; name: string }) {
      count(name);
      return <Text>{useList(id)?.stats.done}</Text>;
    }
    function Home() {
      count('home');
      return <Text>{useCollections().length}</Text>;
    }
    function Title({ id }: { id: string }) {
      count('title of A');
      return <Text>{useCollection(id)?.title}</Text>;
    }
    function DueSoon() {
      count('due soon');
      return <Text>{useUpcoming().total}</Text>;
    }
    await render(
      <>
        <List id={a} name="A" />
        <List id={b} name="B" />
        <Home />
        <Title id={a} />
        <DueSoon />
      </>,
    );
    /** The names that rendered while `change` was made. */
    const during = async (change: () => void) => {
      for (const name of Object.keys(renders)) renders[name] = 0;
      await act(async () => change());
      return Object.keys(renders).filter((name) => renders[name] > 0);
    };
    const [item] = s().trackers[a].queue;
    expect(await during(() => s().tick(a, item))).toEqual(['A']);
    expect(renders.A).toBe(1);
    expect(await during(() => s().setNote(b, 'x', 'hello'))).toEqual(['B']);
    expect(await during(() => s().renameList(a, 'New'))).toEqual(['A', 'home', 'title of A', 'due soon']);
    expect(await during(() => s().setVisibility(a, 'friends'))).toEqual([]);
    expect(await during(() => s().archiveList(b))).toEqual(['home', 'due soon']);
    expect(await during(() => s().tick(a, item))).toEqual([]);
  });

  it('gets the same objects back when nothing changed', async () => {
    const { result, rerender } = await renderHook(() => [useList(a), useCollections(), useUpcoming()]);
    const before = result.current;
    await rerender({});
    result.current.forEach((value, i) => expect(value).toBe(before[i]));
  });
});

describe('useList', () => {
  it('adds dates and pace to what it always returned', async () => {
    const [one, two] = s().trackers[a].queue;
    s().setDue(a, two, dateIn(new Date()));
    s().setDue(a, one, '2099-01-01');
    s().setTarget(a, '2099-01-01');
    const { result } = await renderHook(() => useList(a));
    const list = result.current!;
    expect([list.items.length, list.todo.length, list.done.length, list.next?.id]).toEqual([3, 3, 0, one]);
    expect(list.dated.map((item) => [item.id, item.due])).toEqual([[two, 'today'], [one, 'later']]);
    expect(list.pace).toMatchObject({ status: 'on-track', remaining: 3 });
  });

  it('is null until loaded and for unknown lists, and has no pace without a target', async () => {
    expect((await renderHook(() => useList(b))).result.current).toMatchObject({ pace: null, dated: [] });
    expect((await renderHook(() => useList('nope'))).result.current).toBeNull();
    expect((await renderHook(() => useItem(a, 'nope'))).result.current).toBeNull();
    expect((await renderHook(() => useListMeta(a))).result.current?.origin).toBe('own');
    await act(async () => useStore.setState({ hydrated: false }));
    expect((await renderHook(() => useList(a))).result.current).toBeNull();
  });

  it('moves a date on at midnight without anything else happening', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 0) });
    try {
      s().setDue(a, s().trackers[a].queue[0], '2026-12-31');
      const { result } = await renderHook(() => useList(a));
      expect(result.current!.dated[0].due).toBe('today');
      await act(async () => jest.advanceTimersByTime(61_000));
      expect(result.current!.dated[0].due).toBe('overdue');
    } finally {
      jest.useRealTimers();
    }
  });
});

it('collects what is due across lists, leaving archived ones out', async () => {
  s().setDue(a, s().trackers[a].queue[0], '2099-01-01');
  s().setDue(b, s().trackers[b].queue[0], '2098-01-01');
  const { result } = await renderHook(() => useUpcoming());
  expect(result.current.later.map((entry) => entry.collectionId)).toEqual([b, a]);
  await act(async () => s().archiveList(b));
  expect(result.current.total).toBe(1);
});
