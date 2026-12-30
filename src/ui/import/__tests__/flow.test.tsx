import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { File as StoredFile } from 'expo-file-system';

import { useStore } from '@/state/store';

import { xlsx } from '@/core/import/__fixtures__/makeXlsx';
import { ImportSheet } from '../ImportSheet';
import { useSheet } from '../sheetStore';

const mockRouter = {
  back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), dismissAll: jest.fn(),
  canGoBack: () => true, canDismiss: () => false,
};
let mockParams: Record<string, string> = {};
const mockPick = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: () => mockPick() }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap() {}, step() {}, thud() {}, slam() {}, warned() {}, ticked() {} } }));
// Movement needs native code that Jest does not have.
jest.mock('react-native-reanimated', () => {
  const { View, Text, ScrollView } = jest.requireActual<typeof import('react-native')>('react-native');
  const { useRef } = jest.requireActual<typeof import('react')>('react');
  const chain: unknown = new Proxy(function () {}, { get: (_, key) => (key === 'then' ? undefined : chain), apply: () => chain });
  const to = (value: unknown) => value;
  return {
    __esModule: true,
    default: { View, Text, ScrollView, createAnimatedComponent: to },
    createAnimatedComponent: to, Easing: chain, FadeIn: chain, FadeInDown: chain, FadeOut: chain, LinearTransition: chain,
    useReducedMotion: () => true,
    useSharedValue: (first: unknown) => useRef({ value: first, get: () => first, set() {} }).current,
    useAnimatedStyle: () => ({}), useAnimatedProps: () => ({}), useDerivedValue: () => ({ value: 0, get: () => 0 }),
    withTiming: to, withSpring: to, withDelay: (_: number, value: unknown) => value, withSequence: to, withRepeat: to,
    runOnJS: to, cancelAnimation() {},
  };
});
// Drawn on a canvas, which there is none of here.
jest.mock('@/ui/launcher/DeskPaper', () => ({ DeskPaper: () => null }));
jest.mock('@shopify/react-native-skia', () => new Proxy({}, { get: (_, key) => (key === '__esModule' ? true : () => null) }));
jest.mock('../../styles/World', () => ({ isDarkWorld: () => false }));
jest.mock('../../newlist/Stage', () => ({ Stage: () => null }));
jest.mock('../../styles/StyleCatalogue', () => ({ StyleCatalogue: () => null }));
jest.mock('../../styles/StylePreview', () => ({ StylePreview: () => null }));
jest.mock('../../rewards/Trophy', () => ({ Trophy: () => null }));

const press = async (label: string | RegExp) => {
  await fireEvent.press(screen.getAllByRole('button', { name: label }).at(-1)!);
};
const deleted = jest.fn();
/** Choose this file in the phone's own picker. */
const choose = async (name: string, bytes: Uint8Array, size = bytes.length) => {
  mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///cache/x', name, size }] });
  (StoredFile as unknown as jest.Mock).mockImplementation(() => ({ size, bytes: async () => bytes, delete: deleted }));
  await press(/^Choose a spreadsheet file/);
};
const films = () => xlsx({ sheets: [{ name: 'Films', rows: [
  ['Film', 'Watched', 'Stars', 'Notes'],
  ['Paddington 2', 'yes', 5, 'Cried'], ['Heat', 'no', null, null], ['heat', 'no', null, null], [null, 'yes', null, null],
] }] });

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useStore.setState(useStore.getInitialState(), true);
  useStore.setState({ hydrated: true });
  useSheet.getState().clear();
});

it('makes a list from a file, showing everything first', async () => {
  const before = useStore.getState().order.length;
  await render(<ImportSheet />);
  await choose('films.xlsx', films());
  await waitFor(() => expect(screen.getByText('films.xlsx')).toBeTruthy());
  // The copy the picker made does not stay on the phone.
  expect(deleted).toHaveBeenCalled();
  await press('Next');
  await press('Next');
  await waitFor(() => expect(screen.getByText('Two films to come in')).toBeTruthy());
  expect(screen.getByText(/1 with no name, 1 said twice on the sheet/)).toBeTruthy();
  expect(useStore.getState().order).toHaveLength(before);
  await press('Next');
  await waitFor(() => expect(screen.getByRole('button', { name: /^Make my list, with two films/ })).toBeTruthy());
  await press(/^Make my list/);
  expect(screen.getByText('Two films are in')).toBeTruthy();
  expect(useStore.getState().order).toHaveLength(before + 1);
  const made = Object.values(useStore.getState().lists).find(({ title, id }) => title === 'Films' && id !== 'films')!;
  expect(useStore.getState().trackers[made.id].customItems.map(({ title }) => title)).toEqual(['Paddington 2', 'Heat']);
  await press('Open the list');
  expect(mockRouter.push).toHaveBeenCalledWith(`/list/${made.id}`);
});

it('makes it once, however often it is pressed, and takes it back out', async () => {
  const before = useStore.getState().order.length;
  await render(<ImportSheet />);
  await choose('films.xlsx', films());
  await waitFor(() => expect(screen.getByText('films.xlsx')).toBeTruthy());
  for (let i = 0; i < 3; i++) await press('Next');
  const button = await waitFor(() => screen.getByRole('button', { name: /^Make my list, with/ }));
  await act(async () => void (await Promise.all([fireEvent.press(button), fireEvent.press(button)])));
  expect(useStore.getState().order).toHaveLength(before + 1);
  await press(/^Take it all back out/);
  expect(useStore.getState().order).toHaveLength(before);
});

it('says what to do with a file it cannot read, and makes nothing', async () => {
  await render(<ImportSheet />);
  await choose('old.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  await waitFor(() => expect(screen.getByText(/older Excel file/)).toBeTruthy());
  await choose('huge.xlsx', new Uint8Array(4), 6 * 1024 * 1024);
  await waitFor(() => expect(screen.queryByText(/older Excel file/)).toBeNull());
  expect(screen.getByText(/5 MB is the most/i)).toBeTruthy();
  expect(useSheet.getState().source).toBeNull();
});

it('adds to a list of their own, and passes over what is on it', async () => {
  const id = useStore.getState().createList({
    title: 'Mine', kind: 'queue', formId: 'plain', ranked: true,
    wording: { done: 'watched', todo: 'to watch', noun: 'film' }, items: ['HEAT'],
  })!;
  mockParams = { to: id };
  await render(<ImportSheet />);
  await choose('films.xlsx', films());
  await waitFor(() => expect(screen.getByText('films.xlsx')).toBeTruthy());
  await press('Next');
  await press('Next');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Bring in one film' })).toBeTruthy());
  await press('Bring in one film');
  expect(useStore.getState().trackers[id].customItems.map(({ title }) => title)).toEqual(['HEAT', 'Paddington 2']);
  await press('Open the list');
  expect(mockRouter.dismissTo).toHaveBeenCalledWith(`/list/${id}`);
});

it('asks before adding to a fixed set', async () => {
  mockParams = { to: 'grounds' };
  await render(<ImportSheet />);
  expect(screen.getByText('Make it your own first?')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Choose a spreadsheet file/ })).toBeNull();
  await press('Make it my own');
  expect(screen.getByRole('button', { name: /^Choose a spreadsheet file/ })).toBeTruthy();
});

it('forgets the sheet when the page is left', async () => {
  const page = await render(<ImportSheet />);
  await choose('films.xlsx', films());
  await waitFor(() => expect(useSheet.getState().source).not.toBeNull());
  await page.unmount();
  expect(useSheet.getState().source).toBeNull();
});
