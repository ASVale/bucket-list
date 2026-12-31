import { act, render } from '@testing-library/react-native';

import { useLookupSetting } from '@/services/lookup';
import { useStore } from '@/state/store';

import { RealPicture } from '../RealPicture';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/services/lookup', () => ({
  ...jest.requireActual('@/services/lookup'),
  matchOne: jest.fn(async () => ({ title: 'Heat', subtitle: 'Michael Mann', facts: { year: 1995, art: 'wiki:1:en/a/ab/Heat~jpg' } })),
}));

jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('../../sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, default: { View }, FadeInDown: { duration: () => undefined }, useReducedMotion: () => true };
});

test('opening a card writes the picture and nothing else', async () => {
  useLookupSetting.setState({ on: true, hydrated: true });
  const list = useStore.getState().createList({ title: 'Films', kind: 'list', formId: 'plain', ranked: false, wording: { done: 'seen', todo: 'to see', noun: 'film' } } as never)!;
  const id = useStore.getState().addItem(list, 'Heat')!;
  const collection = useStore.getState().lists[list];
  const item = { ...useStore.getState().trackers[list].customItems[0], status: 'todo' };
  await render(<RealPicture list={{ collection } as never} item={item as never} />);
  await act(async () => {});
  const after = useStore.getState().trackers[list].customItems.find((one) => one.id === id)!;
  expect(after.subtitle).toBeUndefined();
  expect(after.facts).toEqual({ art: 'wiki:1:en/a/ab/Heat~jpg', looked: 'art' });
});
