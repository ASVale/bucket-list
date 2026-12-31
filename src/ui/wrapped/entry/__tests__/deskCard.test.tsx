import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { yearsWithTicks } from '@/core/wrapped';
import { ZONE, emptyYear, richYear, type Person } from '@/core/wrapped/__fixtures__/people';
import { seasonOf, yearsToOpen } from '@/core/wrapped/season';

import { DeskCardView } from '../DeskCard';
import { doneByYear, entryOf } from '../entry';
import { PUT_AWAY_KEY, bringBack } from '../putAway';

const mockPush = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { in: () => undefined, out: () => undefined, inOut: () => undefined, cubic: undefined, sin: undefined },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => true,
    useSharedValue: (value: number) => ({ value, set: () => undefined }),
    withSequence: () => 0,
    withTiming: () => 0,
  };
});
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (run: () => void) => run() }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap: () => undefined } }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true }));

function entryFor({ input: { collections, trackers } }: Person, day: string) {
  const now = new Date(`${day}T12:00:00.000Z`);
  const season = seasonOf(now, ZONE);
  const years = yearsToOpen(season, yearsWithTicks(collections, trackers, ZONE), false);
  return entryOf({ season, years }, doneByYear(collections, trackers, now, ZONE));
}

/** Storage answers a tick after the file is loaded. */
const settle = () => act(async () => { await Promise.resolve(); });

const OPEN = /^The lap of honour\. 2026 so far\. \d+ things, and counting\. Open it$/;
const AWAY = 'Put this away until next December. It stays on the Me tab.';

describe('the card on the home desk', () => {
  beforeEach(async () => {
    mockPush.mockClear();
    await settle();
    await act(async () => bringBack());
  });

  it('is there in December and opens the story', async () => {
    await render(<DeskCardView entry={entryFor(richYear, '2026-12-30')} width={361} />);
    await settle();
    await fireEvent.press(screen.getByLabelText(OPEN));
    expect(mockPush).toHaveBeenCalledWith('/wrapped');
  });

  it('is not there outside the season, or with nothing to tell', async () => {
    const { rerender } = await render(<DeskCardView entry={entryFor(richYear, '2026-06-10')} width={361} />);
    await settle();
    expect(screen.queryByRole('button')).toBeNull();
    await rerender(<DeskCardView entry={entryFor(emptyYear, '2026-12-30')} width={361} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is put away for the December and the January after it, and is back the next December', async () => {
    const { rerender } = await render(<DeskCardView entry={entryFor(richYear, '2026-12-30')} width={361} />);
    await settle();
    await fireEvent.press(screen.getByLabelText(AWAY));
    expect(screen.queryByRole('button')).toBeNull();
    expect(await AsyncStorage.getItem(PUT_AWAY_KEY)).toBe('2026');

    await rerender(<DeskCardView entry={entryFor(richYear, '2027-01-15')} width={361} />);
    expect(screen.queryByRole('button')).toBeNull();

    // A year on, with the same ticks counted as that year's.
    const next = { ...entryFor(richYear, '2026-12-30'), year: 2027 };
    await rerender(<DeskCardView entry={next} width={361} />);
    expect(screen.getByLabelText(AWAY)).toBeTruthy();
  });
});
