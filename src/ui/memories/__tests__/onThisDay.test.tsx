import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';

import type { Memory } from '@/core';
import { useRewardsStore } from '@/state/rewards';
import { useStore } from '@/state/store';
import { Me } from '@/ui/me/Me';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('@/ui/layout', () => ({ useLayout: () => ({ size: 'compact', gutter: 16 }) }));
jest.mock('@/ui/shell/room', () => ({ useContentWidth: () => 393 }));
jest.mock('@/ui/sketch/buttons', () => ({ TextButton: () => null }));
jest.mock('@/ui/onboarding/AccountPrompt', () => ({ AccountPrompt: () => null }));
jest.mock('@/ui/rewards/Rhythm', () => ({ Rhythm: () => null }));
jest.mock('@/ui/wrapped/entry/MeCard', () => ({ MeCardView: () => null }));
jest.mock('@/ui/me/ExampleHistory', () => ({ ExampleHistory: () => null }));
jest.mock('@/ui/me/FirstBadge', () => ({ FirstBadge: () => null, isBeginner: () => false }));
jest.mock('@/ui/me/YourLevel', () => ({ YourLevel: () => null }));
jest.mock('@/ui/me/MembershipCard', () => ({ MembershipCard: () => null }));
jest.mock('@/ui/me/Newest', () => ({ Newest: () => null }));
jest.mock('@/ui/me/NextUp', () => ({ NextUp: () => null }));
jest.mock('@/ui/me/Quests', () => ({ Quests: () => null }));
jest.mock('@/ui/me/Receipt', () => ({ Receipt: () => null }));
jest.mock('@/ui/me/YourCalendar', () => ({ YourCalendar: () => null }));
jest.mock('@/ui/me/useSpot', () => ({ useSpot: () => ({ main: 'calendar', below: false, calendar: true, entry: {} }) }));

const mockCard = jest.fn();
jest.mock('../MemoryCard', () => ({
  __esModule: true,
  default: (props: { opens: boolean }) => {
    mockCard(props);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native');
    return <Text>A memory</Text>;
  },
}));
let mockMemory: Partial<Memory> | null = null;
jest.mock('@/core', () => ({ ...jest.requireActual('@/core'), memoryOfTheDay: () => mockMemory }));

const wait = (ms: number) => act(async () => void (await new Promise((done) => setTimeout(done, ms))));

// Jest cannot run `import()`, so what fetches the card is handed the mock above.
jest.mock('../fetchCard', () => ({ fetchCard: async () => jest.requireMock('../MemoryCard').default }));

/** Every distinct state of Me, from the first in which "Your level" can be seen. */
async function watch() {
  const seen: string[] = [];
  const look = () => {
    if (!screen.queryByText('Your level')) return;
    const now = screen.queryByText('A memory') ? 'with the card' : 'without it';
    if (seen.at(-1) !== now) seen.push(now);
  };
  await render(<Me />);
  for (let i = 0; i < 24; i++) {
    look();
    await wait(50);
  }
  return seen;
}

beforeEach(async () => {
  mockCard.mockClear();
  await AsyncStorage.clear();
  useStore.setState({ hydrated: true });
  useRewardsStore.setState({ hydrated: true });
});

it('has its card from the first time Me is seen', async () => {
  mockMemory = { key: 'films/up/2025-12-29' };
  expect(await watch()).toEqual(['with the card']);
  // Lying there already: it does not open its own place.
  expect(mockCard.mock.calls.every(([props]) => props.opens === false)).toBe(true);
});

it('leaves no place for a card when there is no memory', async () => {
  mockMemory = null;
  expect(await watch()).toEqual(['without it']);
  expect(mockCard).not.toHaveBeenCalled();
});

it('draws the page without the card when finding out takes too long, and does not push it down after', async () => {
  mockMemory = { key: 'films/up/2025-12-29' };
  const slow = jest.spyOn(AsyncStorage, 'getItem').mockImplementation(() => new Promise((done) => setTimeout(() => done(null), 800)));
  expect(await watch()).toEqual(['without it']);
  slow.mockRestore();
});
