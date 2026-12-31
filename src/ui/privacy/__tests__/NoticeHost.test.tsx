import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { useSession } from '@/state/session';

import { LOOK_MS, NoticeHost, SETTLE_MS } from '../NoticeHost';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Jest cannot run `import()`, so the one lazy part is fetched the older way.
jest.mock('react', () => {
  const react = jest.requireActual<typeof import('react')>('react');
  const lazy = () => (props: object) =>
    react.createElement(jest.requireActual<typeof import('../NoticeNote')>('../NoticeNote').NoticeNote, props as never);
  return { ...react, lazy };
});
// Drawing and movement need native code that Jest does not have.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const still = { duration: () => still };
  return { __esModule: true, default: { View }, FadeIn: still, SlideInDown: still, useReducedMotion: () => true };
});
jest.mock('@/ui/social/bits', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return { ProblemLine: ({ error }: { error: { kind: string } | null }) => error && createElement(Text, null, error.kind) };
});
jest.mock('@/ui/shell/TabBar', () => ({ useTabBarHeight: () => 77 }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/ui/sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
const mockPush = jest.fn();
let mockPath = ['(tabs)'];
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useSegments: () => mockPath }));
let mockPending: object[] = [];
jest.mock('@/state/rewards', () => ({ usePendingUnlocks: () => mockPending }));
let mockTyping = false;
jest.mock('@/ui/rewards/ceremony/when', () => ({
  ...jest.requireActual<object>('@/ui/rewards/ceremony/when'),
  isTyping: () => mockTyping,
}));

const TITLE = /The privacy notice/;
const SEEN = 'I’ve seen the new privacy notice';
/** Long enough for things to have been quiet. The clock is Jest's: nothing really waits. */
const wait = (ms = SETTLE_MS + 2 * LOOK_MS) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const acknowledge = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  mockPath = ['(tabs)'];
  mockPending = [];
  mockTyping = false;
  mockPush.mockClear();
  acknowledge.mockReset();
  useSession.setState({ noticeChanged: true, acknowledgeNotice: acknowledge });
});

afterEach(() => {
  jest.useRealTimers();
});

it('says nothing when there is nothing to tell', async () => {
  useSession.setState({ noticeChanged: false });
  await render(<NoticeHost />);
  await wait();
  expect(screen.toJSON()).toBeNull();
});

it('leads to the notice and to deleting the account, and answers neither for them', async () => {
  await render(<NoticeHost />);
  await wait();
  expect(await screen.findByText(TITLE)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Read the new privacy notice'));
  await fireEvent.press(screen.getByLabelText('Delete my account'));
  expect(mockPush.mock.calls).toEqual([['/settings/privacy-policy'], ['/settings/delete-account']]);
  expect(acknowledge).not.toHaveBeenCalled();
});

it('goes once it has been recorded', async () => {
  acknowledge.mockImplementation(async () => {
    useSession.setState({ noticeChanged: false });
    return { ok: true, value: {} };
  });
  await render(<NoticeHost />);
  await wait();
  await fireEvent.press(await screen.findByLabelText(SEEN));
  await wait(50);
  expect(acknowledge).toHaveBeenCalledTimes(1);
  expect(screen.toJSON()).toBeNull();
});

it('stays, and says why, when it could not be recorded', async () => {
  acknowledge.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
  await render(<NoticeHost />);
  await wait();
  await fireEvent.press(await screen.findByLabelText(SEEN));
  await wait(50);
  expect(screen.getByText('offline')).toBeTruthy();
  expect(screen.getByText(TITLE)).toBeTruthy();
});

it('can be put aside until the next time the app is opened', async () => {
  const { unmount } = await render(<NoticeHost />);
  await wait();
  await fireEvent.press(await screen.findByLabelText(/^Not now/));
  await wait();
  expect(screen.queryByText(TITLE)).toBeNull();
  expect(acknowledge).not.toHaveBeenCalled();
  await unmount();
  await render(<NoticeHost />);
  await wait();
  expect(await screen.findByText(TITLE)).toBeTruthy();
});

it.each([
  ['a ceremony is due', () => void (mockPending = [{}])],
  ['somebody is typing', () => void (mockTyping = true)],
  ['somebody is in the middle of something', () => void (mockPath = ['settings', 'privacy-policy'])],
])('waits while %s, then comes', async (_when, busy) => {
  busy();
  const { rerender } = await render(<NoticeHost />);
  await wait();
  expect(screen.queryByText(TITLE)).toBeNull();
  mockPending = [];
  mockTyping = false;
  mockPath = ['(tabs)'];
  await rerender(<NoticeHost />);
  await wait();
  expect(await screen.findByText(TITLE)).toBeTruthy();
});
