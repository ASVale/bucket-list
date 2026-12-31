import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, Dimensions } from 'react-native';

import { addVisit, createTracker, tick, type Collection, type Tracker } from '@/core';
import { happeningsOf } from '@/core/calendar';

import { CalendarView, type CalendarViewProps } from '../CalendarView';

/* eslint-disable @typescript-eslint/no-require-imports -- a mock is made before anything is imported */
jest.mock('react-native-reanimated', () => require('@/forms/testing').standingStill());
jest.mock('react-native-gesture-handler', () => require('@/forms/testing').noGestures());
/* eslint-enable @typescript-eslint/no-require-imports */
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (run: (...args: unknown[]) => void, ...args: unknown[]) => run(...args) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap: () => undefined, step: () => undefined } }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true }));
const mockAnnounce = jest.fn();
jest.mock('@/ui/a11y/announce', () => ({ announce: (words: string) => mockAnnounce(words) }));

const list = (id: string, title: string, noun: string): Collection => ({
  id, title, kind: 'queue', formId: 'plain', ranked: false, wording: { done: 'done', todo: 'to do', noun },
  items: Array.from({ length: 4 }, (_, i) => ({ id: `${id}${i}`, title: `${title} ${i}` })),
});
const [films, pubs] = [list('films', 'Films', 'film'), list('pubs', 'Pubs', 'pub')];
const on = (collection: Collection, ticks: Record<number, string>): Tracker =>
  Object.entries(ticks).reduce((tracker, [i, day]) => tick(tracker, `${collection.id}${i}`, new Date(`${day}T12:00:00Z`)), createTracker(collection));

/** One film on the 5th; a film and a pub on the 12th; the first film again in November. */
const trackers = {
  films: addVisit(on(films, { 0: '2026-11-03', 1: '2026-12-05', 2: '2026-12-12' }), 'films0', { id: 'again', at: '2026-11-20T12:00:00Z', note: 'Better' }),
  pubs: on(pubs, { 0: '2026-12-12' }),
};
const all = happeningsOf({ collections: { films, pubs }, trackers }, '2026-12-31', 'Europe/London');

let back: (() => boolean | null | undefined)[] = [];
beforeEach(() => {
  back = [];
  mockAnnounce.mockClear();
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, heard) => {
    back.push(heard as never);
    return { remove: () => void (back = back.filter((one) => one !== heard)) };
  });
});
// The focus is handed back a moment after a layer goes, also by the last test's being cleared away.
afterAll(() => new Promise((resolve) => setTimeout(resolve, 5)));
const androidBack = () => act(async () => void back.at(-1)?.());

const props = (more: Partial<CalendarViewProps> = {}): CalendarViewProps => ({
  today: '2026-12-31', all, boards: [], focused: true,
  onLeave: jest.fn(), onItem: jest.fn(), onWrapped: jest.fn(), onBook: jest.fn(), onLists: jest.fn(), ...more,
});
const press = (name: string | RegExp) => fireEvent.press(screen.getByLabelText(name));
const dialogs = () => screen.container.queryAll(({ props }) => props.role === 'dialog').map(({ props }) => props['aria-label'] ?? props.accessibilityLabel);

const FIFTH = 'Saturday 5 December 2026, Films 1';
const TWELFTH = 'Saturday 12 December 2026, 2 things';

describe('pressing a day', () => {
  it('shows the one thing in it at once, and its real page from there', async () => {
    const about = props();
    await render(<CalendarView {...about} />);
    await press(FIFTH);
    expect(dialogs()).toEqual(['Films 1, Saturday 5 December 2026']);
    await press('Go to the page of Films 1');
    expect(about.onItem).toHaveBeenCalledWith(expect.objectContaining({ key: expect.stringContaining('films1') }));
  });

  it('spreads out more than one, and a thing pressed there is shown; Back undoes one at a time', async () => {
    await render(<CalendarView {...props()} />);
    await press(TWELFTH);
    expect(dialogs()).toEqual([TWELFTH]);
    await press('Pubs 0, on Pubs');
    expect(dialogs()).toEqual([TWELFTH, 'Pubs 0, Saturday 12 December 2026']);
    await androidBack();
    expect(dialogs()).toEqual([TWELFTH]);
    await androidBack();
    expect(dialogs()).toEqual([]);
    // Nothing is open: the next is the phone's own.
    expect(back).toHaveLength(0);
  });

  it('goes by the lists picked: with one of the two left, it is shown at once', async () => {
    await render(<CalendarView {...props()} />);
    await press(/^Pick which lists/);
    await press(/^Pubs/);
    await androidBack();
    await press('Saturday 12 December 2026, Pubs 0');
    expect(dialogs()).toEqual(['Pubs 0, Saturday 12 December 2026']);
    expect(screen.queryByLabelText(FIFTH)).toBeNull();
  });

  it('is nothing for a day with nothing in it: there is no button there', async () => {
    await render(<CalendarView {...props()} />);
    expect(screen.queryByLabelText(/^Sunday 6 December/)).toBeNull();
    expect(screen.getAllByLabelText(/^\w+day \d+ December 2026, /)).toHaveLength(2);
  });
});

describe('the pages', () => {
  it('turn with the arrows, say what they are, and stop at each end', async () => {
    await render(<CalendarView {...props()} />);
    await press('This is the newest page');
    expect(mockAnnounce).not.toHaveBeenCalled();
    await press('Back to November 2026');
    expect(mockAnnounce).toHaveBeenLastCalledWith('November 2026, 2 things');
    expect(screen.getByLabelText('Nothing earlier')).toBeTruthy();
    await press('On to December 2026');
    expect(mockAnnounce).toHaveBeenLastCalledWith('December 2026, 3 things');
  });

  it('say which time it was, for a thing gone back to', async () => {
    await render(<CalendarView {...props({ start: '2026-11' })} />);
    await press('Friday 20 November 2026, Films 0');
    expect(screen.getByText('Films, second time')).toBeTruthy();
    expect(screen.getByText('Better')).toBeTruthy();
  });

  it('close what is open when it is unticked on its own page', async () => {
    const about = props();
    await render(<CalendarView {...about} />);
    await press(FIFTH);
    await screen.rerender(<CalendarView {...about} all={all.filter(({ item }) => item.id !== 'films1')} />);
    expect(dialogs()).toEqual([]);
  });

  it('have today waiting, and a way to the lists, before anything is done', async () => {
    const about = props({ all: [] });
    await render(<CalendarView {...about} />);
    expect(screen.getByText('Today’s square is free')).toBeTruthy();
    await fireEvent.press(screen.getByText('Pick something to tick'));
    expect(about.onLists).toHaveBeenCalled();
  });
});

describe('with a screen reader', () => {
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
  const phone = Dimensions.get('window');
  beforeEach(() => focus.mockClear());
  afterEach(() => act(async () => Dimensions.set({ window: phone })));

  const layer = (name: string) => screen.container.queryAll(({ props }) => props.role === 'dialog' && props['aria-label'] === name)[0]!;
  const scrub = (name: string) => fireEvent(layer(name), 'accessibilityEscape');
  const pressAs = (name: string) => fireEvent.press(screen.getByLabelText(name), { currentTarget: { id: name } });
  /** What the focus was sent to last, once it has had time to go. */
  const focused = async () => {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 5)));
    const to = focus.mock.calls.at(-1)?.[0] as unknown as { id?: string; props?: Record<string, unknown> } | undefined;
    return to?.id ?? to?.props?.['aria-label'];
  };
  const reached = (name: string | RegExp) => screen.queryByLabelText(name, { includeHiddenElements: false }) !== null;
  const LEAF = 'Pubs 0, Saturday 12 December 2026';

  it('a scrub undoes one at a time, and the focus goes in and comes back to what was pressed', async () => {
    await render(<CalendarView {...props()} />);
    await pressAs(TWELFTH);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(reached(/^Pick which lists/)).toBe(false);
    await pressAs('Pubs 0, on Pubs');
    expect(focus).toHaveBeenCalledTimes(2);
    expect(reached('Films 2, on Films')).toBe(false);
    await scrub(LEAF);
    expect(dialogs()).toEqual([TWELFTH]);
    expect(await focused()).toBe('Pubs 0, on Pubs');
    await scrub(TWELFTH);
    expect(dialogs()).toEqual([]);
    expect(await focused()).toBe(TWELFTH);
    expect(reached(/^Pick which lists/)).toBe(true);
  });

  it('still knows the way back after the item’s own page has been over it', async () => {
    const about = props();
    await render(<CalendarView {...about} />);
    await pressAs(FIFTH);
    focus.mockClear();
    await screen.rerender(<CalendarView {...about} focused={false} />);
    expect(await focused()).toBeUndefined();
    await screen.rerender(<CalendarView {...about} focused />);
    await scrub('Films 1, Saturday 5 December 2026');
    expect(await focused()).toBe(FIFTH);
  });

  it('on an iPad the leaf beside a day can be reached and scrubbed too, and the calendar under it cannot be reached', async () => {
    await act(async () => Dimensions.set({ window: { ...phone, width: 1180, height: 820 } }));
    await render(<CalendarView {...props()} />);
    await pressAs(TWELFTH);
    expect(layer(TWELFTH).props.accessibilityViewIsModal).toBe(false);
    expect(reached(/^Pick which lists/)).toBe(false);
    await pressAs('Pubs 0, on Pubs');
    expect(dialogs()).toEqual([TWELFTH]);
    expect(reached('Go to the page of Pubs 0')).toBe(true);
    await fireEvent(screen.getByLabelText('The day'), 'accessibilityEscape');
    expect(dialogs()).toEqual([TWELFTH]);
    await fireEvent(screen.getByLabelText('The day'), 'accessibilityEscape');
    expect(dialogs()).toEqual([]);
    expect(await focused()).toBe(TWELFTH);
  });
});
