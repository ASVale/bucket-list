import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { outcomeOf, type Ballot, type Collection, type ItemView } from '@/core';

import { Matches } from '../Matches';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('../../layout', () => ({ useLayout: () => ({ size: 'compact', width: 393, height: 816 }) }));
jest.mock('../../sketch/buttons', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const Button = ({ label, onPress }: { label: string; onPress: () => void }) => createElement(Text, { onPress }, label);
  return { InkButton: Button, TextButton: Button };
});
// What is on a slip is drawn by the forms; only which slip is lit matters here.
jest.mock('../objects/ItemObject', () => ({ ItemObject: () => null }));
jest.mock('../objects/shared', () => ({ sizeIn: () => ({ width: 200, height: 120 }) }));
jest.mock('../TurnCard', () => ({ TurnCard: () => null }));
/** Every slip the light was put on, in order. */
const mockLit: number[] = [];
let mockReduced = false;
// Movement needs native code that Jest does not have: values go straight to where they were going.
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const last = (_: number, value: unknown) => value;
  return {
    __esModule: true,
    default: { View },
    Easing: { quad: 0, inOut: () => 0 },
    useReducedMotion: () => mockReduced,
    // The light is the only value that starts at -1.
    useSharedValue: (first: number) =>
      useRef({ value: first, set: (to: number) => void (first === -1 && mockLit.push(to)) }).current,
    useDerivedValue: (work: () => number) => ({ value: work() }),
    useAnimatedStyle: () => ({}),
    withDelay: last,
    withTiming: (to: number) => to,
  };
});

const item = (id: string, title: string) => ({ id, title, status: 'todo' }) as unknown as ItemView;
/** The two it froze on. */
const FILMS = [item('portrait', 'Portrait of a Lady on Fire'), item('everything', 'Everything Everywhere All at Once')];
const collection = { id: 'films', formId: 'cinema-tickets', title: 'Films', wording: { noun: 'film', done: 'watched' } } as unknown as Collection;

/**
 * Random numbers from a list, round and round, but only so many of them. A loop
 * that never ends cannot be timed out from outside, as it never lets go of the
 * thread; asking for one number too many is what stops it here.
 */
const LIMIT = 200;
function rollsOf(rolls: readonly number[]) {
  let asked = 0;
  jest.spyOn(Math, 'random').mockImplementation(() => {
    if (++asked > LIMIT) throw new Error('The draw is going round for ever');
    return rolls[(asked - 1) % rolls.length];
  });
}

async function show(hand: ItemView[], stars: number, seen: string[] = []) {
  const ballot = (person: number): Ballot => hand.map(({ id }, at) => ({ itemId: id, vote: at === 0 && person < stars ? 'love' : 'yes' }));
  const { matches } = outcomeOf(hand.map(({ id }) => id), [ballot(0), ballot(1)]);
  const onChoose = jest.fn();
  await render(
    <Matches collection={collection} hand={hand} matches={matches} choosers={2} seen={seen} onChoose={onChoose} onDealAgain={() => {}} width={393} />,
  );
  return onChoose;
}
const press = () => fireEvent.press(screen.getByText('Draw one from the hat'));
/** The draw is about 1.7 s from the press to the winner: twice that is ample. */
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(4000)));

beforeEach(() => {
  jest.useFakeTimers();
  mockLit.length = 0;
  mockReduced = false;
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

// Which slip wins, then where the light sets off: between them every way two can go.
const ROLLS = [0.01, 0.4, 0.6, 0.99].flatMap((first) => [0.01, 0.6, 0.99].map((then) => [first, then, 0.3, 0.8]));

describe.each([0, 1, 2])('two in common, %i gold stars', (stars) => {
  it.each(ROLLS)('draws one and stops: rolls %d, %d, %d, %d', async (...rolls) => {
    const onChoose = await show(FILMS, stars);
    expect(screen.getByText('Two in common')).toBeTruthy();
    rollsOf(rolls);
    await press();
    await settle();
    expect(onChoose).toHaveBeenCalledTimes(1);
    const chosen = onChoose.mock.calls[0][0].item.id;
    expect(FILMS.map(({ id }) => id)).toContain(chosen);
    // It moves at every step, and comes to rest on what was drawn.
    expect(mockLit).toHaveLength(10);
    mockLit.forEach((at, step) => step > 0 && expect(at).not.toBe(mockLit[step - 1]));
    expect(FILMS[mockLit[9]].id).toBe(chosen);
    expect(jest.getTimerCount()).toBe(0);
  });
});

it('draws the other one the second time', async () => {
  const onChoose = await show(FILMS, 1, ['portrait']);
  rollsOf([0.2, 0.9]);
  await press();
  await settle();
  expect(onChoose.mock.calls[0][0].item.id).toBe('everything');
  expect(onChoose.mock.calls[0][1]).toEqual(['portrait', 'everything']);
});

it.each([3, 4, 5, 6, 7, 8])('draws from %i in common', async (count) => {
  const hand = Array.from({ length: count }, (_, i) => item(`i${i}`, `Film ${i}`));
  const onChoose = await show(hand, 1);
  rollsOf([0.7, 0.1, 0.95, 0.4, 0.55]);
  await press();
  await settle();
  expect(onChoose).toHaveBeenCalledTimes(1);
  expect(mockLit).toHaveLength(10);
});

it('needs no draw for the only one in common', async () => {
  const onChoose = await show(FILMS.slice(0, 1), 1);
  expect(screen.queryByText('Draw one from the hat')).toBeNull();
  await settle();
  expect(onChoose).toHaveBeenCalledTimes(1);
});

it('goes straight to the answer with reduced motion', async () => {
  mockReduced = true;
  const onChoose = await show(FILMS, 1);
  rollsOf([0.01]);
  await press();
  expect(onChoose).toHaveBeenCalledTimes(1);
  expect(mockLit).toEqual([]);
});
