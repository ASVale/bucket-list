import { act, renderHook } from '@testing-library/react-native';

import type { Collection, ItemView } from '@/core';

import { useFormTab } from '../tabs';

const list = (id: string, wording = { done: 'watched', todo: 'to watch', noun: 'film' }) => ({ id, title: 'Films', wording }) as Collection;
const items = (...names: string[]) => names.map((id) => ({ id, title: id })) as ItemView[];
const first = { collection: list('films'), todo: items('a', 'b', 'c'), done: items('d') };

test('opens on what is still to do, with both named in the list’s words', async () => {
  const { result } = await renderHook(() => useFormTab(first));
  expect(result.current).toMatchObject({
    tab: 'todo',
    items: first.todo,
    todo: { label: 'To watch', count: 3, selected: true },
    done: { label: 'Watched', count: 1, selected: false },
    listProps: { accessibilityRole: 'tablist', accessibilityLabel: 'Films' },
  });
  expect(result.current.todo.props).toMatchObject({ accessibilityRole: 'tab', accessibilityLabel: 'To watch, 3', 'aria-selected': true });
});

test('a press shows the other, and it stays when something is ticked', async () => {
  const { result, rerender } = await renderHook((props: typeof first) => useFormTab(props), { initialProps: first });
  await act(async () => result.current.done.props.onPress());
  expect(result.current).toMatchObject({ tab: 'done', items: first.done });
  expect(result.current.done.props['aria-selected']).toBe(true);
  expect(result.current.todo.props['aria-selected']).toBe(false);
  await rerender({ ...first, todo: [], done: items('d', 'a', 'b', 'c') });
  expect(result.current).toMatchObject({ tab: 'done', todo: { count: 0 }, done: { count: 4 } });
  await act(async () => result.current.setTab('todo'));
  expect(result.current.items).toEqual([]);
});

test('another list in the same place opens on its own to-do tab', async () => {
  const { result, rerender } = await renderHook((props: typeof first) => useFormTab(props), { initialProps: first });
  await act(async () => result.current.setTab('done'));
  await rerender({ ...first, collection: list('books', { done: 'read', todo: 'to read', noun: 'book' }) });
  expect(result.current).toMatchObject({ tab: 'todo', todo: { label: 'To read' }, done: { label: 'Read' } });
});
