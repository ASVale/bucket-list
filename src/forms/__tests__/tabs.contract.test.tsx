/* eslint-disable @typescript-eslint/no-require-imports -- each form is loaded after its mocks */
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import type { FormId, ItemView } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { StageProvider } from '@/ui/shell/stage';

import { catalogue } from '../catalogue';
import type { ListFormProps } from '../contract';
import { buildFixture } from '../fixtures';
import { useFormTab } from '../shared/tabs';
import { propsOf, said, type Node } from '../testing';
import { capital } from '../words';

jest.setTimeout(60_000);

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/typeface', () => ({ useSharedTypeface: () => require('@shopify/react-native-skia').Skia }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../testing').drawsNothing());

/**
 * Points 8 and 9 of the contract (`contract.ts`), for every form that says it has
 * the two tabs (`tabs: true` in its catalogue entry).
 */
const FORMS: Record<Exclude<FormId, 'plain'>, () => { default: ComponentType<ListFormProps> }> = {
  'tape-shelf': () => require('../tape-shelf'),
  'end-credits': () => require('../end-credits'),
  'the-hob': () => require('../the-hob'),
  'world-map': () => require('../world-map'),
  'scarf-rail': () => require('../scarf-rail'),
  'beer-mats': () => require('../beer-mats'),
  'fell-skyline': () => require('../fell-skyline'),
  'water-map': () => require('../water-map'),
  'bedside-books': () => require('../bedside-books'),
  'fridge-pad': () => require('../fridge-pad'),
  'shadow-board': () => require('../shadow-board'),
  'table-map': () => require('../table-map'),
  'contour-map': () => require('../contour-map'),
  'parcel-pile': () => require('../parcel-pile'),
  'cinema-tickets': () => require('../cinema-tickets'),
  'chalkboard-menu': () => require('../chalkboard-menu'),
  'departure-board': () => require('../departure-board'),
  'sticker-album': () => require('../sticker-album'),
  'water-vials': () => require('../water-vials'),
  'date-due-slip': () => require('../date-due-slip'),
};

function propsFor(formId: FormId | null, fixture: 'sample' | 'long'): ListFormProps {
  const base =
    sampleCollections.find(({ id }) => formId && id === catalogue[formId].drawnFor) ??
    sampleCollections.find((one) => one.formId === formId) ??
    sampleCollections[0];
  // The long one repeats the same things, so each is numbered to be told apart.
  const { collection, tracker } = buildFixture(fixture, base, sampleSeeds[base.id]);
  const items = collection.items.map((item, at) => (fixture === 'long' ? { ...item, title: `No. ${at} ${item.title}` } : item));
  return propsOf({ ...collection, items }, tracker);
}

/** Whether something is in what a list was given to show, however its rows are grouped. */
function holds(data: unknown, id: string, deep = 5): boolean {
  if (typeof data !== 'object' || data === null || deep < 0) return false;
  if ((data as { id?: unknown }).id === id) return true;
  return Object.values(data).some((one) => one === id || holds(one, id, deep - 1));
}

/** On the page, or in the data of a list that draws its rows as they are scrolled to. */
function canBeReached(root: Node, item: ItemView): boolean {
  if (said(root).some((one) => one.includes(item.title))) return true;
  const inList = (node: Node): boolean =>
    holds(node.props?.data, item.id) || holds(node.props?.sections, item.id) ||
    (node.children ?? []).some((child) => typeof child !== 'string' && inList(child));
  return inList(root);
}

async function open(Form: ComponentType<ListFormProps>, props: ListFormProps, width: number) {
  const settle = () => act(async () => void jest.advanceTimersByTime(3000));
  const view = await render(<StageProvider width={width} height={820}><Form {...props} /></StageProvider>);
  await settle();
  const tab = (id: 'todo' | 'done') => {
    const label = capital(props.collection.wording[id]);
    const found = view.queryAllByRole('tab').filter(({ props: own }) => {
      const name = String(own.accessibilityLabel ?? own['aria-label'] ?? '');
      return name === label || name.startsWith(`${label},`);
    });
    if (found.length !== 1) throw new Error(`Expected one tab called "${label}", found ${found.length}`);
    return found[0];
  };
  return {
    tab,
    selected: (id: 'todo' | 'done') => {
      const own = tab(id).props;
      return Boolean(own['aria-selected'] ?? own.accessibilityState?.selected);
    },
    show: async (id: 'todo' | 'done') => {
      await fireEvent.press(tab(id));
      await settle();
    },
    root: () => view.root as unknown as Node,
    close: () => view.unmount(),
  };
}

async function opensOnTodo(Form: ComponentType<ListFormProps>, props: ListFormProps, width: number) {
  const page = await open(Form, props, width);
  try {
    expect([page.selected('todo'), page.selected('done')]).toEqual([true, false]);
    await page.show('done');
    expect([page.selected('todo'), page.selected('done')]).toEqual([false, true]);
    const words = said(page.root());
    expect(props.done.some(({ title }) => words.some((one) => one.includes(title)))).toBe(true);
  } finally {
    await page.close();
  }
}

async function reachesTheLast(Form: ComponentType<ListFormProps>, props: ListFormProps, width: number) {
  const page = await open(Form, props, width);
  try {
    expect(canBeReached(page.root(), props.todo.at(-1)!)).toBe(true);
    await page.show('done');
    expect(canBeReached(page.root(), props.done.at(-1)!)).toBe(true);
  } finally {
    await page.close();
  }
}

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

const tabbed = Object.values(catalogue).flatMap(({ id, tabs }) => (tabs && id !== 'plain' ? [id] : []));
for (const id of tabbed) {
  describe(id, () => {
    const Form = () => FORMS[id]().default;
    test.each([393, 760])('opens on what is still to do, with done on a second tab (%i wide)', (width) =>
      opensOnTodo(Form(), propsFor(id, 'sample'), width));
    test.each([393, 760])('lets the last of 200 be scrolled to, on both tabs (%i wide)', (width) =>
      reachesTheLast(Form(), propsFor(id, 'long'), width));
  });
}

describe('the check itself', () => {
  /** The least a form can do. `most` cuts its list short, as "and 9 more" would. */
  function Least({ most, windowed, ...props }: ListFormProps & { most?: number; windowed?: boolean }) {
    const tabs = useFormTab(props);
    const rows = tabs.items.slice(0, most);
    return (
      <View>
        <View {...tabs.listProps}>
          {[tabs.todo, tabs.done].map((one) => <Pressable key={one.id} {...one.props}><Text>{one.label}</Text></Pressable>)}
        </View>
        {windowed ? (
          <FlatList data={rows} renderItem={({ item }) => <Text>{item.title}</Text>} />
        ) : rows.map((item) => <Text key={item.id}>{item.title}</Text>)}
      </View>
    );
  }
  const Windowed = (props: ListFormProps) => <Least {...props} windowed />;
  const Short = (props: ListFormProps) => <Least {...props} most={9} />;
  const ShortWindowed = (props: ListFormProps) => <Least {...props} most={9} windowed />;

  test('passes a form that does as it should', async () => {
    await opensOnTodo(Least, propsFor(null, 'sample'), 393);
    await reachesTheLast(Least, propsFor(null, 'long'), 393);
    await reachesTheLast(Windowed, propsFor(null, 'long'), 393);
  });

  test('fails one that stops short, and one with no tabs', async () => {
    await expect(reachesTheLast(Short, propsFor(null, 'long'), 393)).rejects.toThrow();
    await expect(reachesTheLast(ShortWindowed, propsFor(null, 'long'), 393)).rejects.toThrow();
    await expect(opensOnTodo(() => <View />, propsFor(null, 'sample'), 393)).rejects.toThrow('Expected one tab');
  });
});
