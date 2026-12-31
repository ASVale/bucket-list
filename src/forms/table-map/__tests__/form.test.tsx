/* eslint-disable @typescript-eslint/no-require-imports -- the form is loaded after its mocks */
import { act, fireEvent, render } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { sampleCollections, sampleSeeds } from '@/data/sample';
import { StageProvider } from '@/ui/shell/stage';

import type { ListFormProps, PlaceExtras } from '../../contract';
import { buildFixture } from '../../fixtures';
import { propsOf, type Node } from '../../testing';

jest.setTimeout(60_000);

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../../testing').standingStill());

/**
 * The form as a whole, on our own drawing: the one map that needs no key. What
 * the two tabs hold is checked for every form in `src/forms/__tests__`; this is
 * what only this form does.
 */
function sample(more: Partial<ListFormProps> = {}): ListFormProps {
  const base = sampleCollections.find(({ id }) => id === 'restaurants')!;
  const { collection, tracker } = buildFixture('sample', base, sampleSeeds[base.id]);
  return { ...propsOf(collection, tracker), ...more };
}

const places = (): PlaceExtras => ({ setTags: jest.fn(), addPlace: jest.fn(() => null), setPlace: jest.fn() });

async function open(props: ListFormProps, width = 393, height = 852, column?: { left: number; width: number }) {
  const Form = require('..').default;
  const view = await render(<StageProvider width={width} height={height} column={column}><Form {...props} /></StageProvider>);
  const settle = () => act(async () => void jest.advanceTimersByTime(3000));
  await settle();
  const press = async (label: string | RegExp) => {
    await fireEvent.press(view.getByLabelText(label));
    await settle();
  };
  /** The places the menu card has been given to show, in order. */
  const onTheMenu = () => {
    type Row = { kind?: string; item?: { title: string } };
    const lists = (node: Node): Row[][] => [
      ...(Array.isArray(node.props?.data) ? [node.props.data as Row[]] : []),
      ...(node.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : lists(child))),
    ];
    // The list is drawn by more than one layer of the same component: the outermost has the rows.
    const rows = lists(view.root as unknown as Node)[0] ?? [];
    return rows.flatMap((row) => (row.kind === 'place' && row.item ? [row.item.title] : []));
  };
  return { view, press, settle, onTheMenu };
}

const fetched = jest.fn();
const opened = jest.spyOn(Linking, 'openURL');

beforeEach(() => {
  jest.useFakeTimers();
  fetched.mockReset();
  opened.mockReset().mockResolvedValue(undefined);
  (globalThis as { fetch?: unknown }).fetch = fetched;
});
afterEach(() => void jest.useRealTimers());

test('filters narrow the menu together, and letting go of them shows it all again', async () => {
  const props = sample({ places: places() });
  const { view, press, onTheMenu } = await open(props);
  expect(onTheMenu()).toHaveLength(props.todo.length);

  await press('Cuisine: Any cuisine');
  await press(/^Italian, \d/);
  await press('Shut the filters');
  const italian = props.todo.filter(({ group }) => group === 'Italian').map(({ title }) => title);
  expect(italian.length).toBeGreaterThan(1);
  expect(onTheMenu()).toEqual(italian);

  await press('Tags: Any tag');
  await press(/^takes a crowd, \d/);
  await press('Shut the filters');
  const both = props.todo.filter(({ group, tags }) => group === 'Italian' && tags?.includes('takes a crowd')).map(({ title }) => title);
  expect(both).toHaveLength(1);
  expect(onTheMenu()).toEqual(both);
  expect(view.getByText(/1 of \d+ · Italian, tagged takes a crowd/)).toBeTruthy();

  await press('Show everything again');
  expect(onTheMenu()).toHaveLength(props.todo.length);
  await view.unmount();
});

test('a place’s card opens it in either street map, by name and area, and asks nothing of anyone until then', async () => {
  const { view, press } = await open(sample({ places: places() }));
  await press(/^Paper Lantern Otter, Japanese · /);
  expect(opened).not.toHaveBeenCalled();

  await press('Open in Google Maps');
  expect(opened).toHaveBeenLastCalledWith('https://www.google.com/maps/search/?api=1&query=Paper%20Lantern%20Otter%2C%20Hackney');
  await press('Open in Apple Maps');
  expect(String(opened.mock.calls.at(-1)?.[0])).toMatch(/^https:\/\/maps\.apple\.com\/place\?coordinate=[\d.,-]+&name=Paper%20Lantern%20Otter$/);
  // Our own drawing is all that has been on screen: nothing went out to fetch anything.
  expect(fetched).not.toHaveBeenCalled();
  await view.unmount();
});

test('ticking from the card lays the knife and fork first, then tells the list', async () => {
  const props = sample({ places: places() });
  const { view, press } = await open(props);
  await press(/^Paper Lantern Otter, Japanese · /);
  await press('We’ve eaten here');
  const otter = props.todo.find(({ title }) => title === 'Paper Lantern Otter')!;
  expect(props.actions.tick).toHaveBeenCalledTimes(1);
  expect(props.actions.tick).toHaveBeenCalledWith(otter.id);
  await view.unmount();
});

test('where the host cannot keep tags or new places, the form does not offer them', async () => {
  const { view, press } = await open(sample());
  expect(view.queryByLabelText('Drop a pin for a place')).toBeNull();
  await press(/^Paper Lantern Otter, Japanese · /);
  expect(view.queryByLabelText(/^Change the tags on/)).toBeNull();
  // The tags themselves are still read out on the card.
  expect(view.getAllByText('counter seats').length).toBeGreaterThan(0);
  await view.unmount();
});

test('with the host’s help, tags are changed from the card', async () => {
  const extras = places();
  const props = sample({ places: extras });
  const { view, press } = await open(props);
  await press(/^Paper Lantern Otter, Japanese · /);
  await press('Change the tags on Paper Lantern Otter');
  await press('Add the tag takes a crowd');
  const otter = props.todo.find(({ title }) => title === 'Paper Lantern Otter')!;
  expect(extras.setTags).toHaveBeenLastCalledWith(otter.id, [...(otter.tags ?? []), 'takes a crowd']);
  await view.unmount();
});

// The last two are the rooms the app itself gives a form on an iPad, lying down and upright: a column inside a wider stage.
test.each([
  [1180, 820, undefined],
  [820, 1180, undefined],
  [320, 568, undefined],
  [912, 820, { left: 20, width: 760 }],
  [696, 1180, { left: 0, width: 620 }],
])('stands up at %i by %i with both tabs and the bell', async (width, height, column) => {
  const props = sample({ places: places() });
  const { view, onTheMenu } = await open(props, width, height, column);
  expect(view.getAllByRole('tab').length).toBeGreaterThanOrEqual(2);
  expect(view.getByLabelText('Pick a place for me')).toBeTruthy();
  expect(onTheMenu()).toHaveLength(props.todo.length);
  await view.unmount();
});

describe('the notice before anything is asked of Google or Apple', () => {
  const room = { width: 393, height: 852, wide: false, bottomInset: 0 };

  test.each([
    ['google', 'Show Google’s map?', /Google sees which area/, /We send Google nothing about you or your list/],
    ['apple', 'Show Apple’s map?', /Apple sees which area/, /We send Apple nothing about you or your list/],
  ] as const)('says what %s learns, and takes no for an answer', async (provider, title, learns, never) => {
    const { Notice } = require('../Sheets');
    const [onYes, onNo] = [jest.fn(), jest.fn()];
    const view = await render(<Notice room={room} provider={provider} onYes={onYes} onNo={onNo} />);
    expect(view.getByText(title)).toBeTruthy();
    expect(view.getByText(learns)).toBeTruthy();
    expect(view.getByText(never)).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Stay on our own drawing'));
    expect([onYes.mock.calls.length, onNo.mock.calls.length]).toEqual([0, 1]);
    await fireEvent.press(view.getByLabelText(title.slice(0, -1)));
    expect(onYes).toHaveBeenCalledTimes(1);
    // Reading the notice sent nothing anywhere.
    expect(fetched).not.toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
    await view.unmount();
  });
});
