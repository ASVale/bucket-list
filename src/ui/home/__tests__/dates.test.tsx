import { render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { flags } from '@/config/flags';
import type { Due } from '@/core';
import { sampleCollections } from '@/data/sample';
import { useStore } from '@/state/store';

import { ErrandBlock } from '../ErrandBlock';
import { ListTile } from '../ListTile';

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const still = { duration: () => still, reduceMotion: () => still, delay: () => still };
  const shared = (value: unknown) => ({ get: () => value, set: () => {} });
  const same = (value: unknown) => value;
  return {
    __esModule: true, default: { View, createAnimatedComponent: same }, FadeIn: still, FadeInDown: still, FadeOut: still, ReduceMotion: {},
    Easing: { out: same, inOut: same, quad: same }, useReducedMotion: () => true, useSharedValue: shared,
    useAnimatedStyle: () => ({}), useAnimatedProps: () => ({}), withDelay: same, withSpring: same, withTiming: same,
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ useRouter: () => ({ push: () => {} }), router: { push: () => {} } }));
jest.mock('../Grip', () => ({ Grip: ({ children }: { children: unknown }) => children }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('@/theme/loading', () => ({ useObjectFonts: () => true, useFontsReady: () => true }));
jest.mock('@/forms/registry', () => ({ preloadForm: () => {} }));

const collectionOf = (id: string) => sampleCollections.find((list) => list.id === id)!;
const long = '2020-01-06';
const DATED = /late|today|tomorrow|due|2020|jan/i;

/** Everything written and everything spoken. */
const said = () => {
  const words: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node === 'string') words.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') {
      const { props, children } = node as { props?: { accessibilityLabel?: string }; children?: unknown };
      if (props?.accessibilityLabel) words.push(props.accessibilityLabel);
      walk(children);
    }
  };
  walk(screen.toJSON());
  return words;
};

beforeEach(() => {
  for (const id of ['shopping', 'films']) {
    const list = useStore.getState().lists[id] ?? collectionOf(id);
    const { trackers } = useStore.getState();
    // The last thing on it was to be done years ago.
    const dated = [...list.items].reverse().find(({ id: item }) => trackers[id]?.entries[item]?.status !== 'done')!;
    useStore.getState().setDue(id, dated.id, { on: long } as Due);
  }
});

it('says nothing of dates that were saved before, as the page ships, and keeps the list\u2019s own order', async () => {
  expect(flags.dueDates).toBe(false);
  const { lists, trackers } = useStore.getState();
  expect(JSON.stringify(trackers.shopping)).toContain(long);

  await render(
    <View>
      <ErrandBlock collection={lists.shopping} few={3} onMenu={() => {}} onSlip={() => {}} />
      <ListTile collection={lists.films} width={170} height={128} onMenu={() => {}} />
    </View>,
  );
  expect(said().filter((words) => DATED.test(words))).toEqual([]);

  const own = lists.shopping.items.filter(({ id }) => trackers.shopping.entries[id]?.status !== 'done').map(({ title }) => title);
  const shown = screen.getAllByRole('checkbox').map((row) => String(row.props.accessibilityLabel).split(',')[0]);
  expect(shown).toEqual(own.slice(0, 3));
});

it('has a list\u2019s name on its picture and in what is spoken, and no count', async () => {
  const { films } = useStore.getState().lists;
  await render(<ListTile collection={films} width={170} height={128} onMenu={() => {}} />);
  expect(screen.getByRole('button').props.accessibilityLabel).toBe(`${films.title}, example`);
  expect(said().filter((words) => words !== films.title && words !== `${films.title}, example`)).toEqual([]);
});
