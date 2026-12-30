import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { VISIT_LIMITS } from '@/core';
import { useStore } from '@/state/store';
import { useItem } from '@/state/useList';

import { WentAgain } from '../WentAgain';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockRouter = { push: jest.fn(), back: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('../../sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('../../pictures/Print', () => {
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Print: ({ label, onPress }: { label: string; onPress: () => void }) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} /> };
});
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, default: { View }, FadeInDown: { duration: () => undefined }, useReducedMotion: () => true };
});

/** Done in the example, and not gone back to there. */
const AT = { id: 'pubs', itemId: 'lamb-and-flag' };
const store = useStore.getState;
const visits = () => store().trackers[AT.id]!.entries[AT.itemId]?.visits ?? [];
const press = (name: string | RegExp) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const write = (words: string) => act(async () => void fireEvent.changeText(screen.getByLabelText(/What you want to say/), words));
const add = (day: number, more = {}) => store().addVisit(AT.id, AT.itemId, { at: `2026-01-${String(day).padStart(2, '0')}T12:00:00.000Z`, ...more })!;

function Card() {
  const found = useItem(AT.id, AT.itemId);
  return found ? <WentAgain list={found.list} item={found.item} /> : null;
}

beforeEach(() => {
  jest.clearAllMocks();
  store().eraseAll();
  useStore.setState({ hydrated: true });
  store().tick(AT.id, AT.itemId);
  expect(visits()).toEqual([]);
});

it('adds to the visits an example came with, and touches none of them', async () => {
  const harp = () => store().trackers.pubs!.entries['the-harp']!.visits!;
  const [came] = harp();
  expect(came!.id).toBe('example-the-harp-2');
  const id = store().addVisit('pubs', 'the-harp', { at: '2026-12-01T12:00:00.000Z', note: 'Mine' })!;
  expect(id).not.toBe(came!.id);
  expect(harp()).toEqual([came, { id, at: '2026-12-01T12:00:00.000Z', note: 'Mine' }]);
  store().removeVisit('pubs', 'the-harp', id);
  expect(harp()).toEqual([came]);
});

it('asks one quiet question, and writes down a day and a comment', async () => {
  await render(<Card />);
  const before = store().trackers[AT.id]!.entries[AT.itemId];
  await press(/^Went back\?/);
  await write('  Quieter this time ');
  await press('Write it down');
  expect(visits()).toEqual([{ id: expect.any(String), at: expect.any(String), note: 'Quieter this time' }]);
  expect(store().trackers[AT.id]!.entries[AT.itemId]).toMatchObject({ doneAt: before!.doneAt, status: 'done' });
  expect(screen.getByText('Quieter this time')).toBeTruthy();
  expect(screen.getByText(/^Today, /)).toBeTruthy();
});

it('needs no comment, and goes on to a picture when asked', async () => {
  await render(<Card />);
  await press(/^Went back\?/);
  await press('Write it down and add a picture');
  expect(mockRouter.push).toHaveBeenCalledWith(`/list/pubs/picture/lamb-and-flag?visit=${visits()[0]!.id}`);
});

it('keeps nothing after “Never mind”, and keeps loose words if the card is closed', async () => {
  const { unmount } = await render(<Card />);
  await press(/^Went back\?/);
  await write('Not this');
  await press('Never mind');
  expect(visits()).toEqual([]);
  await press(/^Went back\?/);
  await write('But this');
  await act(async () => unmount());
  expect(visits()).toEqual([expect.objectContaining({ note: 'But this' })]);
});

it('changes one, and asks before taking one off', async () => {
  add(2, { note: 'First' });
  add(9);
  await render(<Card />);
  await press('Change what you wrote on 2 Jan 2026');
  await write('');
  await press('Keep the changes');
  expect(visits()[0]).not.toHaveProperty('note');
  await press('Take off the time on 9 Jan 2026');
  expect(visits()).toHaveLength(2);
  await press('Keep it');
  await press('Take off the time on 9 Jan 2026');
  await press('Take it off');
  expect(visits()).toHaveLength(1);
});

it('folds away the earlier ones and long comments, and says when there is no more room', async () => {
  for (let n = 0; n < VISIT_LIMITS.perItem; n++) add(1 + (n % 28), n === 0 ? {} : { note: `Visit ${n}` });
  store().editVisit(AT.id, AT.itemId, visits().at(-1)!.id, { note: 'word '.repeat(100) });
  await render(<Card />);
  expect(screen.queryByRole('button', { name: /^Went back\?/ })).toBeNull();
  expect(screen.getByText(/all 50 there is room for/)).toBeTruthy();
  await press('Show the 45 before these');
  expect(screen.getAllByRole('button', { name: /^Take off the time/ })).toHaveLength(50);
  await press('Read it all');
  expect(screen.getByRole('button', { name: 'Fold it up' })).toBeTruthy();
});
