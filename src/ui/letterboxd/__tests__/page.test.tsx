import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { File as StoredFile } from 'expo-file-system';

import { bytes, csv, exportZip, HEADS } from '@/core/letterboxd/__fixtures__/makeExport';
import { NO_ROOM, useSaving } from '@/state/saving';
import { useStore } from '@/state/store';

import { BringIn } from '../BringIn';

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
/** Choose these files in the phone's own picker. */
const choose = async (files: { name: string; bytes: Uint8Array }[], button: string | RegExp = /^Choose the zip/) => {
  mockPick.mockResolvedValue({ canceled: false, assets: files.map(({ name, bytes: data }) => ({ uri: name, name, size: data.length })) });
  (StoredFile as unknown as jest.Mock).mockImplementation((uri: string) => {
    const file = files.find(({ name }) => name === uri)!;
    return { size: file.bytes.length, bytes: async () => file.bytes, delete: jest.fn() };
  });
  await press(button);
};
const zip = (stars = 4) => ({
  name: 'letterboxd-madeup.zip',
  bytes: exportZip({
    watched: [['2024-01-01', 'Paddington 2', 2017, 'https://boxd.it/p'], ['2024-01-01', 'Heat', 1995, 'https://boxd.it/h']],
    diary: [['2025-03-02', 'Heat', 1995, 'https://boxd.it/x', stars, '', '', '2025-03-01']],
    ratings: [['2025-03-02', 'Heat', 1995, 'https://boxd.it/h', stars]],
    watchlist: [['2026-01-01', 'Stalker', 1979, 'https://boxd.it/s']],
  }),
});
const lists = () => Object.values(useStore.getState().lists);
const named = (title: string) => lists().find((list) => list.title === title)!;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useStore.setState(useStore.getInitialState(), true);
  useStore.setState({ hydrated: true });
});

it('makes a list out of the zip, showing everything first', async () => {
  const before = lists().length;
  await render(<BringIn />);
  await choose([zip()]);
  await waitFor(() => expect(screen.getByText('What was in it')).toBeTruthy());
  expect(screen.getAllByLabelText('Reviews: not in the file').length).toBeGreaterThan(0);
  await press('Next');
  await waitFor(() => expect(screen.getByText('Three films to come in')).toBeTruthy());
  expect(lists()).toHaveLength(before);
  const button = await waitFor(() => screen.getByRole('button', { name: 'Bring in three films' }));
  await act(async () => void (await Promise.all([fireEvent.press(button), fireEvent.press(button)])));
  expect(screen.getByText('Three films are in')).toBeTruthy();
  expect(lists()).toHaveLength(before + 1);
  const made = named('Films from Letterboxd');
  expect(made).toMatchObject({ formId: 'end-credits', kind: 'queue' });
  await press(/^Take it all back out/);
  expect(lists()).toHaveLength(before);
});

it('brings a list there already up to date, and puts it back exactly as it was', async () => {
  mockParams = { to: 'films' };
  const before = useStore.getState();
  await render(<BringIn />);
  await choose([zip()]);
  await waitFor(() => expect(screen.getByText('What was in it')).toBeTruthy());
  await press('Next');
  // Paddington 2 is on the example list; the other two are not.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Bring in two films, update one' })).toBeTruthy());
  await press('Bring in two films, update one');
  const { trackers } = useStore.getState();
  expect(trackers.films.customItems.map(({ title }) => title)).toEqual(['Heat', 'Stalker']);
  expect(trackers.films.entries['paddington-2']).toMatchObject({ status: 'done', letterboxd: { link: 'https://boxd.it/p' } });
  await press(/^Take it all back out/);
  expect(useStore.getState().trackers.films).toBe(before.trackers.films);
  expect(useStore.getState().lists.films).toBe(before.lists.films);
});

it('says so when there is nothing new, and changes nothing', async () => {
  mockParams = { to: 'films' };
  await render(<BringIn />);
  await choose([zip()]);
  await waitFor(() => expect(screen.getByText('What was in it')).toBeTruthy());
  await press('Next');
  await press(await waitFor(() => screen.getByRole('button', { name: /^Bring in two/ }) && /^Bring in two/));
  await screen.unmount();
  const after = useStore.getState().trackers.films;
  await render(<BringIn />);
  await choose([zip()]);
  await waitFor(() => expect(screen.getByText('What was in it')).toBeTruthy());
  await press('Next');
  await waitFor(() => expect(screen.getByText('It is all there already')).toBeTruthy());
  await press('Nothing new to bring in');
  expect(useStore.getState().trackers.films).toBe(after);
});

it('asks which list a file is when neither its name nor its headings say', async () => {
  await render(<BringIn />);
  await choose([{ name: 'export.csv', bytes: bytes(csv([HEADS.watched, ['2024-01-01', 'Heat', 1995, '']])) }]);
  await waitFor(() => expect(screen.getByText('Which one is “export.csv”?')).toBeTruthy());
  await press('My watchlist');
  await press('Next');
  await waitFor(() => expect(screen.getByText('1 to watch')).toBeTruthy());
});

it('takes the files one at a time, and says what to do with a wrong one', async () => {
  await render(<BringIn />);
  await choose([{ name: 'shopping.csv', bytes: bytes('Item,Price\nMilk,1\n') }]);
  await waitFor(() => expect(screen.getByText('That did not come from Letterboxd')).toBeTruthy());
  await choose([{ name: 'watched.csv', bytes: bytes(csv([HEADS.watched, ['2024-01-01', 'Heat', 1995, '']])) }]);
  await waitFor(() => expect(screen.getByText(/^One file of the five/)).toBeTruthy());
  await choose([{ name: 'watchlist.csv', bytes: bytes(csv([HEADS.watchlist, ['2024-01-01', 'Stalker', 1979, '']])) }], 'Add another file');
  await waitFor(() => expect(screen.getByText(/^2 files of the five/)).toBeTruthy());
});

it('brings nothing in when there is no room for it, and says so', async () => {
  useSaving.setState({ left: NO_ROOM + 200 });
  const before = useStore.getState().trackers.films;
  await render(<BringIn />);
  await choose([zip()]);
  await waitFor(() => expect(screen.getByText('What was in it')).toBeTruthy());
  await press('Next');
  await waitFor(() => expect(screen.getByText('There is no room for that on this device')).toBeTruthy());
  await press('Too much to keep here');
  expect(useStore.getState().trackers.films).toBe(before);
  useSaving.setState({ left: null });
});
