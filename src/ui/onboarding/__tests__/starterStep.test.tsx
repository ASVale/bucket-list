import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { setBackend, type CommunityListSummary } from '@/services/backend';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { useHome } from '@/ui/home/homeStore';

import { StarterStep } from '../StarterStep';

/** With no server: the real one is switched on in the config. */
jest.mock('@/config/server', () => ({ ...jest.requireActual('@/config/server'), server: null }));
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
jest.mock('../TickLine', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    TickLine: ({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: () => void }) => (
      <Text accessibilityRole="radio" accessibilityLabel={label} aria-checked={on} onPress={onChange}>{`${label} ${note ?? ''}`}</Text>
    ),
  };
});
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
  useGroups: () => ({ status: 'ready', data: [] }),
  useCommunity: () => ({ status: 'ready', items: mockItems, error: null, refresh: jest.fn() }),
  communityActions: {
    // As the real one: they have the list by the time the answer comes.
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

/** Every suggestion as it stands: its place, its name, and whether it is ticked or theirs already. */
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
  await fireEvent.press(screen.getByText('Add 3 lists'));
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
  await fireEvent.press(screen.getByText('Add 3 lists'));
  await fireEvent.press(screen.getAllByRole('checkbox')[4]);
  expect(page()).toEqual(before);
});

it('shows what is left to add when some did not make it', async () => {
  await render(<StarterStep />);
  await fireEvent.press(screen.getByText('Add 3 lists'));
  await act(async () => mockSaves[0]());
  mockFails = true;
  await act(async () => mockSaves[1]());
  await act(async () => mockSaves[2]());
  expect(screen.getByText('Add 2 lists')).toBeTruthy();
  expect(page().filter(([, ticked, here]) => ticked && !here)).toHaveLength(2);
});

describe('the example lists', () => {
  const fresh = useStore.getInitialState();
  const examples = () => useStore.getState().order.filter((id) => useStore.getState().meta[id]?.origin === 'sample');
  const chosen = (label: string) => {
    const { props } = screen.getByRole('radio', { name: label });
    return props['aria-checked'] ?? props.accessibilityState?.checked;
  };
  /** Say yes to the page with no suggestion added. */
  const goOn = async () => {
    for (const title of ['Munros', 'Nolan films', 'Lidos']) await fireEvent.press(screen.getByRole('checkbox', { name: new RegExp(`^${title},`) }));
    await fireEvent.press(screen.getByText('Go to my lists'));
  };

  beforeEach(() => {
    const { lists, order, meta, trackers } = fresh;
    useStore.setState({ hydrated: true, lists, order, meta, trackers });
    useHome.setState({ pinned: [], hydrated: true });
  });
  afterEach(() => setBackend(null));

  it('in the preview are kept unless they say otherwise, and then all go, touched or not', async () => {
    const [first] = examples();
    useStore.getState().renameList(first!, 'Mine now');
    await render(<StarterStep />);
    expect(chosen('Keep them')).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Start with no lists' }));
    await goOn();
    expect(examples()).toEqual([]);
  });

  describe('with a server', () => {
    beforeEach(() => setBackend({ auth: { google: {} } } as never));

    it('go unless they say otherwise', async () => {
      expect(examples().length).toBeGreaterThan(5);
      await render(<StarterStep />);
      expect(chosen('Start without them')).toBe(true);
      expect(screen.getByText(/You haven’t touched any of these/)).toBeTruthy();
      await goOn();
      expect(examples()).toEqual([]);
    });

    it('are all still there one press away', async () => {
      const all = examples();
      await render(<StarterStep />);
      await fireEvent.press(screen.getByRole('radio', { name: 'Keep them' }));
      await goOn();
      expect(examples()).toEqual(all);
    });

    it('stay if they have been ticked, written on, renamed, added to, pinned or saved to the account, and the page says so', async () => {
      const store = useStore.getState();
      const [ticked, noted, renamed, added, pinned, saved] = examples() as [string, string, string, string, string, string];
      const todo = (id: string) => store.trackers[id]!.queue[0] ?? store.lists[id]!.items[0]!.id;
      store.tick(ticked, todo(ticked));
      store.setNote(noted, todo(noted), 'With Sam');
      store.renameList(renamed, 'Mine now');
      store.addItem(added, 'One of my own');
      useHome.setState({ pinned: [pinned] });
      useStore.setState(({ meta }) => ({ meta: { ...meta, [saved]: { ...meta[saved], sync: {} } } }) as never);
      const own = store.createList({ title: 'My own', kind: 'set', formId: 'plain' } as never)!;
      await render(<StarterStep />);
      expect(screen.getByText(/The 6 you’ve ticked, written on or changed are yours and stay/)).toBeTruthy();
      await goOn();
      expect(examples().sort()).toEqual([ticked, noted, renamed, added, pinned, saved].sort());
      expect(useStore.getState().lists[own]).toBeTruthy();
    });
  });
});
