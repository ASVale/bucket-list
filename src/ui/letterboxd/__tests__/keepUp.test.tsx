import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { flags } from '@/config/flags';
import { feedXml } from '@/core/letterboxd/__fixtures__/makeExport';
import { parseFeed } from '@/core/letterboxd';
import type { FilmSource, Latest } from '@/services/letterboxd';
import { resetOtherStores } from '@/services/backend/local/otherStores';
import { useLetterboxd } from '@/state/letterboxd';
import { useStore } from '@/state/store';

import { FilmsNews } from '../FilmsNews';
import { checkNow, isDue } from '../keepUp';
import { KeepUpCard } from '../KeepUpCard';
import { newsText } from '../words';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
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
jest.mock('@shopify/react-native-skia', () => new Proxy({}, { get: (_, key) => (key === '__esModule' ? true : () => null) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap() {}, step() {}, thud() {}, slam() {}, warned() {}, ticked() {} } }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/services/notifications', () => ({ cancelAll: async () => {} }));
jest.mock('@/config/flags', () => ({ flags: { letterboxdFeed: true, demoHistory: false } }));
const mockSource: { works: boolean; latest: jest.Mock } = { works: true, latest: jest.fn() };
jest.mock('@/services/letterboxd', () => ({ filmSource: (): FilmSource => mockSource }));

const switchOn = (on: boolean) => void ((flags as { letterboxdFeed: boolean }).letterboxdFeed = on);
const says = (...entries: Parameters<typeof feedXml>[0][number][]): Latest => ({ ok: true, lines: parseFeed(feedXml(entries), '2026-12-29') });
const heat = { title: 'Heat', year: 1995, on: '2026-12-01', stars: '4.5' };
const mirror = { title: 'Mirror', year: 1975, on: '2026-12-20', id: 2 };
const films = () => useStore.getState().trackers.films;
const following = () => useLetterboxd.getState().following.films;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

beforeEach(() => {
  switchOn(true);
  mockSource.works = true;
  mockSource.latest.mockReset().mockResolvedValue(says(heat));
  useStore.setState(useStore.getInitialState(), true);
  useStore.setState({ hydrated: true });
  useLetterboxd.getState().reset();
  useLetterboxd.setState({ hydrated: true });
});

it('is not there, and asks nothing, while the switch is off', async () => {
  switchOn(false);
  useLetterboxd.getState().follow('films', 'dave');
  const page = await render(<KeepUpCard listId="films" />);
  expect(page.toJSON()).toBeNull();
  await checkNow('films');
  expect(isDue('films', Date.now())).toBe(false);
  expect(mockSource.latest).not.toHaveBeenCalled();
});

it('brings in what is new once, and says what came', async () => {
  useLetterboxd.getState().follow('films', 'dave');
  await checkNow('films');
  expect(films().customItems.map(({ title }) => title)).toEqual(['Heat']);
  expect(following().news).toMatchObject({ added: 1, changed: 0 });
  mockSource.latest.mockResolvedValue(says(mirror, heat));
  await checkNow('films');
  expect(films().customItems.map(({ title }) => title)).toEqual(['Heat', 'Mirror']);
  const before = films();
  await checkNow('films');
  expect(films()).toBe(before);
});

it('does not tick again what was un-ticked here', async () => {
  useLetterboxd.getState().follow('films', 'dave');
  await checkNow('films');
  const id = films().customItems[0].id;
  useStore.getState().untick('films', id);
  await checkNow('films');
  expect(films().entries[id].status).toBe('todo');
});

it('looks by itself at most once an hour, and never again for a name nobody has', () => {
  const { follow, heard } = useLetterboxd.getState();
  follow('films', 'dave');
  expect(isDue('films', Date.now())).toBe(true);
  heard('films', { askedAt: hoursAgo(0.9) });
  expect(isDue('films', Date.now())).toBe(false);
  heard('films', { askedAt: hoursAgo(1.1), trouble: 'offline' });
  expect(isDue('films', Date.now())).toBe(true);
  heard('films', { askedAt: hoursAgo(50), trouble: 'unknown' });
  expect(isDue('films', Date.now())).toBe(false);
  expect(isDue('books', Date.now())).toBe(false);
});

it('drops an answer that comes after it was disconnected', async () => {
  let answer!: (latest: Latest) => void;
  mockSource.latest.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  useLetterboxd.getState().follow('films', 'dave');
  const look = checkNow('films');
  void checkNow('films');
  useLetterboxd.getState().forget('films');
  answer(says(heat));
  await look;
  expect(mockSource.latest).toHaveBeenCalledTimes(1);
  expect(films().customItems).toEqual([]);
  expect(following()).toBeUndefined();
});

it('asks again when another name was given meanwhile', async () => {
  let answer!: (latest: Latest) => void;
  mockSource.latest.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
  useLetterboxd.getState().follow('films', 'dave');
  const look = checkNow('films');
  useLetterboxd.getState().forget('films');
  useLetterboxd.getState().follow('films', 'jo');
  mockSource.latest.mockResolvedValue(says(mirror));
  answer(says(heat));
  await look;
  expect(mockSource.latest).toHaveBeenLastCalledWith('jo');
  expect(films().customItems.map(({ title }) => title)).toEqual(['Mirror']);
});

it('forgets the name with the list, and with everything else', async () => {
  const { follow } = useLetterboxd.getState();
  follow('films', 'dave');
  useStore.getState().deleteList('films');
  expect(following()).toBeUndefined();
  follow('books', 'dave');
  await resetOtherStores();
  expect(useLetterboxd.getState().following).toEqual({});
});

it('connects, checks and disconnects from the card, and never asks for a password', async () => {
  await render(<KeepUpCard listId="films" />);
  expect(screen.getAllByLabelText('Your Letterboxd username')).toHaveLength(1);
  expect(screen.getByText(/never asked for your password/)).toBeTruthy();
  const field = () => screen.getByLabelText('Your Letterboxd username');
  await fireEvent.changeText(field(), 'dave smith');
  await fireEvent.press(screen.getByRole('button', { name: /^Connect/ }));
  expect(screen.getByText(/only letters, numbers and underscores/)).toBeTruthy();
  expect(mockSource.latest).not.toHaveBeenCalled();
  await fireEvent.changeText(field(), 'letterboxd.com/Dave');
  await fireEvent.press(screen.getByRole('button', { name: /^Connect/ }));
  await waitFor(() => expect(screen.getByText('One film from Letterboxd.')).toBeTruthy());
  expect(mockSource.latest).toHaveBeenCalledWith('dave');
  expect(screen.getByText(/^Last checked today at/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Disconnect/ }));
  expect(following()).toBeUndefined();
  expect(films().customItems).toHaveLength(1);
});

it.each([
  ['unknown', 'Nobody there is called dave'], ['closed', 'Letterboxd would not show it'], ['busy', 'Letterboxd is busy'],
  ['offline', 'No answer'], ['changed', 'It could not be read'],
] as const)('says what is wrong: %s', async (trouble, title) => {
  mockSource.latest.mockResolvedValue({ ok: false, trouble });
  useLetterboxd.getState().follow('films', 'dave');
  const before = films();
  await checkNow('films');
  await render(<KeepUpCard listId="films" />);
  expect(screen.getByText(title)).toBeTruthy();
  expect(films()).toBe(before);
});

it('says in a browser that it is for the app', async () => {
  mockSource.works = false;
  await render(<KeepUpCard listId="films" />);
  expect(screen.getByText(/A browser is not allowed to look at it/)).toBeTruthy();
  expect(screen.queryByLabelText('Your Letterboxd username')).toBeNull();
});

it('puts a quiet line on the list, only for what has just come', async () => {
  const { follow, heard } = useLetterboxd.getState();
  follow('films', 'dave');
  heard('films', { news: { added: 1, changed: 0, at: hoursAgo(5) } });
  await render(<FilmsNews listId="films" />);
  expect(screen.queryByText(/from Letterboxd/)).toBeNull();
  await act(async () => heard('films', { news: { added: 3, changed: 0, at: hoursAgo(0) } }));
  expect(screen.getByText('Three films from Letterboxd')).toBeTruthy();
});

it('counts from the last time it looked', () => {
  const now = new Date(2026, 11, 29, 15, 0);
  const since = (day: number) => new Date(2026, 11, day, 9, 0).toISOString();
  const news = { added: 3, changed: 0, at: now.toISOString() };
  expect(newsText({ ...news, since: since(26) }, now)).toBe('Three films from Letterboxd since Saturday');
  expect(newsText({ ...news, since: since(29) }, now)).toBe('Three films from Letterboxd since earlier today');
  expect(newsText({ ...news, added: 0, changed: 12, since: since(1) }, now)).toBe('12 films brought up to date from Letterboxd since 1 Dec 2026');
});
