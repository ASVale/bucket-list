import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { CommunityListSummary } from '@/services/backend';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';

import { StarterStep } from '../StarterStep';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap: jest.fn(), step: jest.fn(), slam: jest.fn(), warned: jest.fn() } }));
jest.mock('@/ui/layout', () => ({ useLayout: () => ({ size: 'compact', width: 393, height: 852 }) }));
jest.mock('@/ui/sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('@/ui/styles/MiniObject', () => ({ MiniObject: () => null }));
jest.mock('@/ui/launcher/miniatures', () => ({ miniatureFor: () => ({ span: 'narrow' }) }));
jest.mock('../PencilTick', () => ({ PencilTick: () => null }));
jest.mock('../TickLine', () => ({ TickLine: () => null }));
jest.mock('../looks', () => ({ communityLook: () => ({}), exampleThing: () => undefined }));
jest.mock('../StepPage', () => ({
  Problem: () => null,
  usePagePad: () => 16,
  pageWidth: () => 393,
  StepPage: ({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) => (
    <>
      {children}
      {footer}
    </>
  ),
}));

const mockItems = ['Munros', 'Nolan films', 'Lidos', 'Pixar films', 'Hercule Poirot novels', 'Piers'].map((title) => ({
  id: title, title, itemCount: 10, official: true, interests: ['films'], formId: 'plain',
})) as unknown as CommunityListSummary[];
const mockSaves: (() => void)[] = [];
let mockFails = false;
jest.mock('@/state/social', () => ({
  useCommunity: () => ({ status: 'ready', items: mockItems, error: null, refresh: jest.fn() }),
  communityActions: {
    // As the real one: the list is on the desk by the time the answer comes.
    saveCopy: (id: string) =>
      new Promise((done) =>
        mockSaves.push(() => {
          if (mockFails) return done({ ok: false, error: { kind: 'offline' } });
          const { useStore: store } = jest.requireActual('@/state/store');
          store.setState((state: { lists: object }) => ({ lists: { ...state.lists, [id]: { id } } }));
          done({ ok: true, value: id });
        }),
      ),
  },
}));

/** Every suggestion as it stands: its place, its name, and whether it is ticked or on the desk already. */
const page = () =>
  screen.getAllByRole('checkbox').map(({ props }) => [
    props.accessibilityLabel,
    props['aria-checked'] ?? props.accessibilityState?.checked,
    props['aria-disabled'] ?? props.accessibilityState?.disabled,
  ]);

beforeEach(() => {
  mockSaves.length = 0;
  mockFails = false;
  useStore.setState({ hydrated: true, lists: {}, order: [], meta: {} });
  useSession.setState({ finishStep: jest.fn() } as never);
});

it('keeps the suggestions and their ticks as they are while the chosen lists are added', async () => {
  await render(<StarterStep />);
  const before = page();
  expect(before.filter(([, ticked]) => ticked)).toHaveLength(3);
  await fireEvent.press(screen.getByText('Add 3 lists to my desk'));
  for (let i = 0; i < 3; i++) {
    expect(page()).toEqual(before);
    await act(async () => mockSaves[i]());
    expect(page()).toEqual(before);
  }
  expect(Object.keys(useStore.getState().lists).sort()).toEqual(['Lidos', 'Munros', 'Nolan films']);
});

it('ignores a press on a suggestion while they are being added', async () => {
  await render(<StarterStep />);
  const before = page();
  await fireEvent.press(screen.getByText('Add 3 lists to my desk'));
  await fireEvent.press(screen.getAllByRole('checkbox')[4]);
  expect(page()).toEqual(before);
});

it('shows what is left to add when some did not make it', async () => {
  await render(<StarterStep />);
  await fireEvent.press(screen.getByText('Add 3 lists to my desk'));
  await act(async () => mockSaves[0]());
  mockFails = true;
  await act(async () => mockSaves[1]());
  await act(async () => mockSaves[2]());
  expect(screen.getByText('Add 2 lists to my desk')).toBeTruthy();
  expect(page().filter(([, ticked, here]) => ticked && !here)).toHaveLength(2);
});
