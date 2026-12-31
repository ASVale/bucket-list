import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { announce } from '@/ui/a11y/announce';

import { SampleStory } from '../SampleStory';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-gesture-handler', () => jest.requireActual('@/forms/testing').noGestures());
jest.mock('react-native-reanimated', () => jest.requireActual('@/forms/testing').standingStill());
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (run: () => void) => run() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap: () => undefined, step: () => undefined } }));
jest.mock('@/ui/a11y/announce', () => ({ announce: jest.fn() }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('../share/useYearPicture', () => ({
  PICTURE_SHAPE: 0.8,
  useYearPicture: () => ({ state: 'ready', uri: 'data:image/png;base64,', png: '', again: () => undefined }),
}));

const later = () => act(async () => { await new Promise((done) => setTimeout(done, 30)); });

it('says it is a sample on every card, keeps and sends nothing, and ends at their own lists', async () => {
  const begin = jest.fn();
  await render(<SampleStory year={2026} onLeave={() => undefined} onBegin={begin} />);
  await later();

  const cards = 14;
  for (let at = 1; at <= cards; at++) {
    expect(screen.getByLabelText(`${at} of ${cards}`)).toBeTruthy();
    expect(screen.getByText('SAMPLE', { includeHiddenElements: true })).toBeTruthy();
    expect(jest.mocked(announce).mock.lastCall![0]).toMatch(/^Sample\. /);
    if (at < cards) {
      await fireEvent.press(screen.getByLabelText('The next one'));
      await later();
    }
  }

  // The same finale has these two for a real year.
  for (const label of [/save/i, /send/i, /share/i, /photo/i]) expect(screen.queryAllByRole('button', { name: label, includeHiddenElements: true })).toEqual([]);
  await fireEvent.press(screen.getByLabelText('Start your own year'));
  expect(begin).toHaveBeenCalledTimes(1);

  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(AsyncStorage.multiSet).not.toHaveBeenCalled();
  expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
});
