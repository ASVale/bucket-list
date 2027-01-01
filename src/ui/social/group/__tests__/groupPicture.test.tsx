import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useLookupSetting } from '@/services/lookup';
import { useStore } from '@/state/store';

import { GroupThing } from '../GroupThing';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/services/lookup', () => ({ ...jest.requireActual('@/services/lookup'), matchOne: jest.fn(async () => null) }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useRouter: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, default: { View }, FadeInDown: { duration: () => undefined }, useReducedMotion: () => true };
});
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('@/forms/registry', () => ({ getForm: () => ({ info: { backdrop: '#000000' } }) }));
jest.mock('@/state/live', () => ({ useLive: () => {} }));
jest.mock('@/state/social', () => ({ useGroups: () => ({ data: [] }) }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true }));
jest.mock('../../../sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('../../../avatars/Avatar', () => ({ Avatar: () => null }));
jest.mock('../../../home/Faces', () => ({ Faces: () => null }));
jest.mock('../../../letterboxd/OnLetterboxd', () => ({ OnLetterboxd: () => null }));
jest.mock('../../../pictures/PictureEntry', () => ({ PictureEntry: () => null }));
jest.mock('../../../recipes/RecipeEntry', () => ({ RecipeEntry: () => null }));
jest.mock('../../../sheets/WentAgain', () => ({ WentAgain: () => null }));
jest.mock('../../comments/Comments', () => ({ Comments: () => null }));
jest.mock('../dress', () => ({ dressOf: () => ({ names: 'Inter' }), facesOf: () => [], SHEET: { name: '#000000', small: '#000000' } }));
jest.mock('../people', () => ({ useFace: () => null, usePeople: () => ({ others: [], count: 2, myId: 'me', company: null }) }));
jest.mock('../pieces', () => ({ Artwork: () => null, MarkButton: () => null, TickBox: () => null }));
jest.mock('../SayBox', () => ({ SayBox: () => null }));
jest.mock('../Thoughts', () => ({ Thoughts: () => null }));
jest.mock('../useGroupList', () => ({
  alsoLine: () => '',
  takeOffLine: () => '',
  useGroupList: () => ({ progress: { data: undefined }, tickOf: () => null, tick: () => null, untick: () => {} }),
}));

const ART = 'wiki:1:en/a/ab/Heat~jpg';
const TAKE_OFF = 'Wrong picture? Take it off for everyone in the group';

async function open(art?: string) {
  const id = useStore.getState().createList({ title: 'Films', kind: 'list', formId: 'plain', ranked: false, wording: { done: 'seen', todo: 'to see', noun: 'film' } } as never)!;
  const itemId = useStore.getState().addItem(id, 'Heat')!;
  if (art) useStore.getState().fillIn(id, itemId, { facts: { art } });
  const now = () => useStore.getState().trackers[id].customItems[0];
  await render(<GroupThing list={{ collection: useStore.getState().lists[id] } as never} item={{ ...now(), status: 'todo' } as never} groupId="group" />);
  await act(async () => {});
  return now;
}

beforeEach(() => useLookupSetting.setState({ on: true, hydrated: true }));

test('the card shows the picture and its credit, and takes it off for the group’s list', async () => {
  const now = await open(ART);
  expect(screen.getByRole('link', { name: /See the source$/ })).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByText(TAKE_OFF)));
  expect(now().facts?.art).toBe('none');
});

test('nothing is shown where there is no picture', async () => {
  await open();
  expect(screen.queryByRole('link', { name: /See the source$/ })).toBeNull();
  expect(screen.queryByText(TAKE_OFF)).toBeNull();
});

test('nothing is shown with looked-up pictures switched off', async () => {
  useLookupSetting.setState({ on: false });
  await open(ART);
  expect(screen.queryByRole('link', { name: /See the source$/ })).toBeNull();
  expect(screen.queryByText(TAKE_OFF)).toBeNull();
});
