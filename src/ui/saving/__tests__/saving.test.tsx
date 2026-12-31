import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useSaving } from '@/state/saving';
import { useStore } from '@/state/store';

import { SavingHost } from '../SavingHost';
import { troubleWords } from '../words';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Jest cannot run `import()`, so the one lazy part is fetched the older way.
jest.mock('react', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  const lazy = () => (props: object) =>
    react.createElement(jest.requireActual<typeof import('../SavingNote')>('../SavingNote').SavingNote, props as never);
  return { ...react, lazy };
});
// Drawing and movement need native code that Jest does not have.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const still = { duration: () => still };
  return { __esModule: true, default: { View }, FadeIn: still, SlideInDown: still, useReducedMotion: () => true };
});
jest.mock('@/ui/shell/TabBar', () => ({ useTabBarHeight: () => 77 }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/ui/sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
const mockPush = jest.fn();
let mockPath = ['(tabs)'];
jest.mock('expo-router', () => {
  const router = { push: (...to: unknown[]) => mockPush(...to) };
  return { router, useRouter: () => router, useSegments: () => mockPath };
});
let mockTyping = false;
jest.mock('@/ui/rewards/ceremony/when', () => ({
  ...jest.requireActual<object>('@/ui/rewards/ceremony/when'),
  isTyping: () => mockTyping,
}));
const mockSheet = jest.fn(async (..._args: unknown[]) => 'downloaded');
jest.mock('@/ui/import/saveSheet', () => ({ saveAsSpreadsheet: (...args: unknown[]) => mockSheet(...args) }));
const mockFlush = jest.fn(async () => {});
const mockAccept = jest.fn(async (_id: string | null) => {});
jest.mock('@/state/saving', () => ({
  ...jest.requireActual<object>('@/state/saving'),
  flushSaves: () => mockFlush(),
  acceptDamage: (id: string | null) => mockAccept(id),
}));

const FINE = { unsaved: null, unread: false, damaged: [], left: null, refused: null, over: null };
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(400)));

beforeEach(async () => {
  await useStore.persist.rehydrate();
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPath = ['(tabs)'];
  mockTyping = false;
  useSaving.setState(FINE);
});
afterEach(() => {
  jest.useRealTimers();
});

it('says nothing while all is well', async () => {
  await render(<SavingHost />);
  await settle();
  expect(screen.toJSON()).toBeNull();
});

it('says that the device is full, for which list, and what can be done', async () => {
  useSaving.setState({ unsaved: { ids: ['pubs'], full: true } });
  await render(<SavingHost />);
  await settle();
  expect(screen.getByText('This device is full')).toBeTruthy();
  expect(screen.getByText(/^Your last changes to “London pubs” are not saved\./)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Save a copy of London pubs as a spreadsheet'));
  await settle();
  expect(mockSheet).toHaveBeenCalledWith('London pubs', expect.any(Array));
  expect(screen.getByText('Saved. Look in your downloads.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('The list’s settings'));
  expect(mockPush).toHaveBeenCalledWith('/list/pubs/settings');
  await fireEvent.press(screen.getByLabelText('Try to save again'));
  await settle();
  expect(mockFlush).toHaveBeenCalled();
  expect(screen.getByText(/^That did not work/)).toBeTruthy();
  await act(async () => useSaving.setState({ unsaved: null }));
  expect(screen.toJSON()).toBeNull();
});

it('waits for the end of a word, and stays out of the way where room is made', async () => {
  useSaving.setState({ unsaved: { ids: ['pubs'], full: true } });
  mockTyping = true;
  await render(<SavingHost />);
  await settle();
  expect(screen.toJSON()).toBeNull();
  mockTyping = false;
  await settle();
  expect(screen.getByText('This device is full')).toBeTruthy();
  mockPath = ['settings', 'pictures'];
  await screen.rerender(<SavingHost />);
  await settle();
  expect(screen.toJSON()).toBeNull();
});

it('gives back the words that there was no room for, at once', async () => {
  mockTyping = true;
  mockPath = ['list', '[id]'];
  useSaving.setState({ refused: '“Milk”' });
  await render(<SavingHost />);
  expect(screen.getByText(/^“Milk” was not added, because this device is full/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('All right'));
  expect(useSaving.getState().refused).toBeNull();
});

it('says at once when something is more than may be kept, and why', async () => {
  mockTyping = true;
  mockPath = ['list', '[id]'];
  useSaving.setState({ over: { what: '“Rice”', why: 'item' } });
  await render(<SavingHost />);
  expect(screen.getByText('That is too long to keep')).toBeTruthy();
  expect(screen.getByText(/^“Rice” was not kept, because there is too much written about it\./)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('All right'));
  expect(useSaving.getState().over).toBeNull();
  for (const why of ['items', 'text', 'item', 'lists', 'link'] as const) {
    const { title, text } = troubleWords({ kind: 'over', what: '“Milk”', why }, () => undefined);
    expect([title, text]).toEqual([expect.stringMatching(/^[A-Z]/), expect.stringMatching(/^“Milk” was not .*\.$/)]);
  }
});

it('tells of a damaged list, and lets the damaged copy go only when asked', async () => {
  useSaving.setState({ damaged: [{ id: 'pubs', title: 'London pubs', got: 38, had: 40 }] });
  await render(<SavingHost />);
  await settle();
  expect(screen.getByText('Part of “London pubs” is damaged')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Keep the damaged copy for now. Ask me next time'));
  expect(screen.toJSON()).toBeNull();
  expect(mockAccept).not.toHaveBeenCalled();
  await screen.unmount();
  await render(<SavingHost />);
  await settle();
  await fireEvent.press(screen.getByLabelText('Carry on with what is here, and let the damaged copy go'));
  expect(mockAccept).toHaveBeenCalledWith('pubs');
});

it('has words for everything that can happen', () => {
  const words = (trouble: Parameters<typeof troubleWords>[0]) => Object.values(troubleWords(trouble, (id) => (id === 'gone' ? undefined : id))).join(' ');
  expect(words({ kind: 'unsaved', ids: ['a', 'b', 'c'], full: false })).toContain('Your last changes to three lists are here');
  expect(words({ kind: 'unsaved', ids: ['a', 'b'], full: false })).toContain('“a” and “b”');
  expect(words({ kind: 'unsaved', ids: ['gone'], full: true })).toContain('your lists');
  const damaged = (got: number, had: number | null, id: string | null = 'a') => words({ kind: 'damaged', damage: { id, title: 'A', got, had } });
  expect(damaged(3, 9)).toContain('3 of the 9 things saved for it could be read');
  expect(damaged(1, null)).toContain('1 thing could be read, and it is on it now');
  expect(damaged(0, 9)).toContain('None of what was saved for it could be read');
  expect(damaged(0, null)).toContain('None of what was saved for it could be read');
  expect(damaged(0, null, null)).toContain('Some old lists');
  expect(words({ kind: 'unread' })).toContain('still on this device');
  expect(words({ kind: 'low' })).toContain('Everything is saved so far');
});
