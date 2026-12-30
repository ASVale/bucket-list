import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FREE } from '@/core/entitlements';
import { useEntitlements } from '@/state/entitlements';

import { AdSlot } from '../AdSlot';

const mockFlags = { ads: false, purchases: false, demoBackend: true };
jest.mock('@/config/flags', () => ({
  get flags() {
    return mockFlags;
  },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Line drawing only; it needs native animation code that Jest does not have.
jest.mock('@/ui/sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const slot = <AdSlot placement="discover-results" itemsBefore={12} usingSince="2020-01-01T00:00:00.000Z" />;

/** Let the lazy half load and the provider answer. */
const settle = () => act(async () => void (await new Promise((done) => setTimeout(done, 50))));

beforeEach(() => {
  mockFlags.ads = false;
  useEntitlements.setState({ entitlements: FREE, hydrated: true });
});

it('renders nothing at all while the switch is off', async () => {
  await render(slot);
  await settle();
  expect(screen.toJSON()).toBeNull();
});

it('shows a labelled house notice when switched on', async () => {
  mockFlags.ads = true;
  await render(slot);
  expect(await screen.findByText('Ad')).toBeTruthy();
  expect(screen.getByText('from Bucket List')).toBeTruthy();
});

it('renders nothing for a member, or before the saved tier is known', async () => {
  mockFlags.ads = true;
  useEntitlements.setState({ hydrated: false });
  await render(slot);
  await settle();
  expect(screen.toJSON()).toBeNull();
  await act(async () => {
    useEntitlements.setState({
      hydrated: true,
      entitlements: { tier: 'full-set', source: 'preview', since: '2026-12-28T09:00:00.000Z' },
    });
  });
  await settle();
  expect(screen.toJSON()).toBeNull();
});

it('fills only one of two slots for the same place', async () => {
  mockFlags.ads = true;
  await render(
    <>
      {slot}
      {slot}
    </>,
  );
  await settle();
  expect(screen.getAllByText('Ad')).toHaveLength(1);
});

it('goes away, gap and all, when hidden', async () => {
  mockFlags.ads = true;
  await render(slot);
  await fireEvent.press(await screen.findByText('Why this ad?'));
  await fireEvent.press(screen.getByText('Hide it'));
  expect(screen.toJSON()).toBeNull();
});
