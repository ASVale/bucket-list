import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useSaving } from '@/state/saving';
import { useStore } from '@/state/store';
import { useList } from '@/state/useList';

import { AddTo } from '../AddTo';
import type { Suggesting } from '../suggestion';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('../../sketch/Sketch', () => ({ Sketch: () => null }));

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, default: { View }, FadeInDown: { duration: () => undefined }, useReducedMotion: () => true };
});

const store = useStore.getState;
function Card({ id, lookup }: { id: string; lookup?: Suggesting }) {
  const list = useList(id);
  return list ? <AddTo list={list} lookup={lookup} /> : null;
}
const field = () => screen.getByLabelText(/one of your own|Return adds it/);
const write = (words: string) => act(async () => void fireEvent.changeText(field(), words));
const enter = () => act(async () => void fireEvent(field(), 'submitEditing'));
const press = (name: string | RegExp) => act(async () => void fireEvent.press(screen.getByRole('button', { name })));
const typedIn = (id: string) => store().trackers[id]!.customItems.map(({ title }) => title);

beforeEach(() => {
  jest.clearAllMocks();
  store().eraseAll();
  useStore.setState({ hydrated: true });
  useSaving.setState({ left: null, refused: null, unsaved: null });
});

it('adds one after another, and takes either back', async () => {
  await render(<Card id="books" />);
  const before = typedIn('books').length;
  await write('Orlando');
  await enter();
  await write('Emma');
  await press('Add Emma');
  expect(typedIn('books').slice(before)).toEqual(['Orlando', 'Emma']);
  expect(field().props.value).toBe('');
  expect(screen.getAllByRole('button', { name: /^Undo adding/ }).map(({ props }) => props.accessibilityLabel)).toEqual(['Undo adding Emma', 'Undo adding Orlando']);
  await press('Undo adding Orlando');
  expect(typedIn('books').slice(before)).toEqual(['Emma']);
});

it('says what is on the list already, and opens it', async () => {
  await render(<Card id="books" />);
  const before = typedIn('books').length;
  await write('middlemarch');
  await enter();
  expect(typedIn('books')).toHaveLength(before);
  await press(/^Middlemarch\. Already on the list/);
  expect(mockRouter.push).toHaveBeenCalledWith(expect.stringMatching(/^\/list\/books\/item\//));
});

it('shows how many were pasted before adding them, and undoes them together', async () => {
  await render(<Card id="books" />);
  const before = typedIn('books').length;
  await write('Orlando\nEmma\nMiddlemarch\n');
  expect(typedIn('books')).toHaveLength(before);
  expect(screen.getByText('Two books to add')).toBeTruthy();
  await press('Add all 2');
  expect(typedIn('books').slice(before)).toEqual(['Orlando', 'Emma']);
  await press(/^Undo adding/);
  expect(typedIn('books')).toHaveLength(before);
});

it('finds what a ready-made set has first, and adds a new one only when asked to', async () => {
  await render(<Card id="countries" />);
  const chosen = () => store().trackers.countries!.shortlist ?? [];
  const madagascar = store().lists.countries!.items.find(({ title }) => title === 'Madagascar')!.id;
  await act(async () => store().unshortlist('countries', madagascar));
  await write('Madag');
  await enter();
  expect(typedIn('countries')).toEqual([]);
  await press('Put Madagascar on the shortlist');
  expect(chosen()).toContain(madagascar);
  await press('Undo adding Madagascar');
  expect(chosen()).not.toContain(madagascar);
  await write('Madag');
  await press('Add “Madag” as a new one');
  expect(typedIn('countries')).toEqual(['Madag']);
});

it('keeps what was written when the device is full, and says so', async () => {
  await render(<Card id="books" />);
  const before = typedIn('books').length;
  await act(async () => useSaving.setState({ left: 0 }));
  await write('Orlando');
  await enter();
  expect(typedIn('books')).toHaveLength(before);
  expect(field().props.value).toBe('Orlando');
  expect(screen.getByText(/There is no room left on this device/)).toBeTruthy();
});

it('offers Letterboxd on a list of films, and nowhere else', async () => {
  const view = await render(<Card id="films" />);
  await press('Bring in from Letterboxd');
  expect(mockRouter.push).toHaveBeenCalledWith('/letterboxd?to=films');
  await view.unmount();
  await render(<Card id="books" />);
  expect(screen.queryByRole('button', { name: /Letterboxd/ })).toBeNull();
  await press('Add from a spreadsheet');
  expect(mockRouter.push).toHaveBeenLastCalledWith('/import?to=books');
});

it('offers the real thing where there is a lookup, fills it in, and never waits for it', async () => {
  const orlando = { key: 'ol1', item: { title: 'Orlando', subtitle: 'Virginia Woolf', facts: { year: 1928 } }, detail: '1928, Virginia Woolf', artwork: 'ol:1' };
  const lookup = { suggestions: [orlando, ...Array.from({ length: 9 }, (_, at) => ({ key: `x${at}`, item: { title: `Orla ${at}` } }))], onText: jest.fn(), onAdded: jest.fn() };
  await render(<Card id="books" lookup={lookup} />);
  expect(screen.queryByRole('button', { name: /^Add Orla/ })).toBeNull();
  await write('Orla');
  expect(lookup.onText).toHaveBeenLastCalledWith('Orla');
  expect(screen.getAllByRole('button', { name: /^Add Orla.+/ })).toHaveLength(6);
  await press('Add Orlando, 1928, Virginia Woolf');
  const added = store().trackers.books!.customItems.at(-1)!;
  expect(added).toMatchObject({ title: 'Orlando', subtitle: 'Virginia Woolf', facts: { year: 1928 } });
  expect(lookup.onAdded).toHaveBeenCalledWith(added.id, orlando);
  // The same name again says it is there; Return adds just what was written.
  await write('Orlan');
  await enter();
  expect(typedIn('books').at(-1)).toBe('Orlan');
});

it('asks before an undo takes a note with it', async () => {
  await render(<Card id="books" />);
  await write('Orlando');
  await enter();
  const added = store().trackers.books!.customItems.at(-1)!.id;
  await act(async () => store().setNote('books', added, 'From Rachel'));
  await press('Undo adding Orlando');
  expect(typedIn('books')).toContain('Orlando');
  screen.getByText(/Its note goes with it/);
  await press('Keep it');
  await press('Undo adding Orlando');
  await press('Undo it');
  expect(typedIn('books')).not.toContain('Orlando');
});
