import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';

import { beginRating } from '@/core';
import { DEFAULT_AVATAR, DEFAULT_TITLE, type Quest } from '@/core/rewards';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import {
  connectRewards,
  refreshRewards,
  REWARDS_STORAGE_KEY,
  setSettingUp,
  usePendingUnlocks,
  useRewards,
  useRewardsStore,
  useWeeklyQuests,
  useYearInReview,
  withoutRewards,
} from '../rewards';
import { useStore, type NewList } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const lists = () => useStore.getState();
const rewards = () => useRewardsStore.getState();
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const types = () => rewards().log.events.map(({ type }) => type);

const films: NewList = {
  title: 'Films to see',
  kind: 'queue',
  formId: 'plain',
  ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  items: Array.from({ length: 12 }, (_, i) => `Film ${i}`),
};

/** The week's quests are drawn by the date and a random seed, so both stand still. */
beforeAll(() => {
  jest.useFakeTimers({
    now: new Date('2026-12-29T12:00:00.000Z'),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
      'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval',
      'setTimeout', 'clearTimeout',
    ],
  });
});
afterAll(() => jest.useRealTimers());
const resetRewards = () => {
  const random = jest.spyOn(Math, 'random').mockReturnValue(0.5);
  rewards().reset();
  random.mockRestore();
};
let disconnect = () => {};
/** A list of twelve films, on a device where rewards have already begun. */
let id = '';
let items: string[] = [];
const tickOff = (count: number, from = 0) =>
  items.slice(from, from + count).forEach((item) => lists().tick(id, item));

beforeEach(async () => {
  disconnect();
  lists().eraseAll();
  Object.keys(lists().lists).forEach((sample) => lists().deleteList(sample));
  useStore.setState({ hydrated: true });
  useRewardsStore.setState({ hydrated: true });
  resetRewards();
  disconnect = connectRewards(useStore);
  id = lists().createList(films)!;
  items = [...lists().trackers[id].queue];
  useRewardsStore.setState({ log: { ...rewards().log, events: [] } });
  await settle();
});
afterAll(() => disconnect());

describe('starting', () => {
  /** A phone the app has just been put on: the example lists and nothing else. */
  const brandNew = () => {
    disconnect();
    lists().eraseAll();
    resetRewards();
    disconnect = connectRewards(useStore);
  };
  const film = () => {
    const [list] = sampleCollections;
    const example = sampleSeeds[list.id].done!.find(({ sentiment }) => sentiment)!.itemId;
    return { list: list.id, example, todo: lists().trackers[list.id].queue[0] };
  };
  const nothingDone = { ticks: 0, ratings: 0, notes: 0, listsStarted: 0, listsFinished: 0, badges: 0, awards: 0 };

  it('starts a new person at level 1 with nothing done', async () => {
    brandNew();
    const { result } = await renderHook(() => ({
      pending: usePendingUnlocks(), state: useRewards(), year: useYearInReview(new Date().getFullYear()),
    }));
    expect(result.current.state).toMatchObject({ points: 0, unlocks: [], level: { level: 1 }, counts: nothingDone });
    expect(result.current.state.streak).toMatchObject({ current: 0, longest: 0 });
    expect(result.current.year.total).toBe(0);
    expect(result.current.pending).toEqual([]);
    expect(rewards().log.events).toEqual([]);
  });

  it('gives the first badge for the first tick, on an example list too, and once only', async () => {
    brandNew();
    const { result } = await renderHook(() => usePendingUnlocks());
    const { list, todo } = film();
    await act(async () => {
      lists().tick(list, todo);
      await settle();
    });
    expect(result.current.map(({ refId }) => refId)).toContain('wet-ink');
    expect(refreshRewards().counts).toMatchObject({ ticks: 1, listsStarted: 1 });
    await act(async () => rewards().acknowledge(result.current.map(({ id: unlock }) => unlock)));
    await act(async () => {
      lists().untick(list, todo);
      lists().tick(list, todo);
      await settle();
    });
    expect(result.current).toEqual([]);
  });

  it('counts an example once the person has rated or noted it', () => {
    brandNew();
    const { list, example } = film();
    lists().rate(list, beginRating(lists().trackers[list].ratings, example, lists().trackers[list].entries[example].sentiment!));
    expect(refreshRewards().counts).toMatchObject({ ticks: 1, ratings: 1 });
    expect(types()).toEqual(expect.arrayContaining(['ticked', 'rated']));
  });

  it('gives nothing for the lists put on the desk during sign-up', () => {
    brandNew();
    const community = { ...lists().lists[sampleCollections[0].id], id: 'community-y' };
    // Not even when borrowing a list happens to be one of the week's three.
    const { week } = rewards().quests[0];
    const quests = (['save-list', 'create-list', 'tick-any'] as const).map(
      (kind): Quest => ({ id: `${week}-${kind}`, week, kind, goal: 1 }),
    );
    useRewardsStore.setState({ quests });
    setSettingUp(true);
    lists().addList(community);
    setSettingUp(false);
    expect(refreshRewards()).toMatchObject({ points: 0, unlocks: [] });
    expect(types()).toEqual([]);
    // Afterwards it is their own doing, and does both.
    lists().addList({ ...community, id: 'community-z' });
    expect(types()).toEqual(['saved-community-list', 'completed-quest']);
  });

  it('counts nothing somebody else ticked', () => {
    brandNew();
    const { list, todo } = film();
    lists().tick(list, todo, new Date(), true);
    expect(refreshRewards().counts.ticks).toBe(0);
    expect(types()).toEqual([]);
  });

  it('takes back quietly what the examples had earned before, and has the first badge still to come', async () => {
    brandNew();
    const { list, todo } = film();
    // As an earlier version left it.
    disconnect();
    useRewardsStore.setState({
      counted: null, started: true, titleId: 'groundhopper', avatarId: 'owl-with-popcorn', social: { friends: 3 },
      announced: ['badge:wet-ink:1'], kept: { 'badge:wet-ink:1': 1, 'badge:well-stamped:1': 1 },
    });
    disconnect = connectRewards(useStore);
    const { result } = await renderHook(() => usePendingUnlocks());
    expect(refreshRewards()).toMatchObject({ points: 0, unlocks: [] });
    expect(rewards()).toMatchObject({ kept: {}, social: {}, titleId: DEFAULT_TITLE, avatarId: DEFAULT_AVATAR, counted: 'own' });
    expect(result.current).toEqual([]);
    await act(async () => {
      lists().tick(list, todo);
      await settle();
    });
    expect(result.current.map(({ refId }) => refId)).toContain('wet-ink');
  });

  it('counts the examples while the switch is on, and says nothing either way', async () => {
    brandNew();
    const { result } = await renderHook(() => ({ pending: usePendingUnlocks(), state: useRewards() }));
    await act(async () => rewards().setCountExamples(true));
    expect(result.current.state.counts.ticks).toBeGreaterThan(100);
    expect(result.current.state.unlocks.length).toBeGreaterThan(20);
    expect(result.current.pending).toEqual([]);
    await act(async () => rewards().setCountExamples(false));
    expect(result.current.state).toMatchObject({ points: 0, unlocks: [], counts: nothingDone });
    expect(result.current.pending).toEqual([]);
    expect(rewards().log.events).toEqual([]);
  });

  it('waits until both stores have loaded', () => {
    disconnect();
    useStore.setState({ hydrated: false });
    useRewardsStore.setState({ started: false });
    disconnect = connectRewards(useStore);
    lists().tick(id, items[0]);
    expect(rewards()).toMatchObject({ started: false });
    expect(types()).toEqual([]);
    useStore.setState({ hydrated: true });
    expect(rewards().started).toBe(true);
  });
});

describe('noticing', () => {
  it('records ticks, ratings, notes, dates and new lists by itself', () => {
    lists().setDue(id, items[0], '2099-01-01');
    lists().tick(id, items[0]);
    lists().rate(id, beginRating(lists().trackers[id].ratings, items[0], 'loved'));
    lists().setNote(id, items[0], 'Private thoughts');
    lists().createList({ ...films, title: 'Another' });
    lists().addList({ ...lists().lists[id], id: 'community-x', items: [] });
    const quiet = types().filter((type) => type !== 'completed-quest');
    expect(quiet).toEqual(['set-due-date', 'ticked', 'met-due-date', 'rated', 'noted', 'created-list', 'saved-community-list']);
    expect(JSON.stringify(rewards().log)).not.toMatch(/Private|Film|Another/);
  });

  it('keeps only ids and numbers from an explicit event', () => {
    rewards().record({ type: 'made-friend', at: 1, name: 'Sam' } as never);
    rewards().record({ type: 'nonsense', at: 1 } as never);
    expect(rewards().log.events).toEqual([{ type: 'made-friend', at: 1 }]);
  });

  it('ignores sweeping changes made without rewards', async () => {
    withoutRewards(() => tickOff(10));
    await settle();
    const { result } = await renderHook(() => usePendingUnlocks());
    expect(types()).toEqual([]);
    expect(refreshRewards().counts.ticks).toBe(10);
    expect(result.current).toEqual([]);
    lists().tick(id, items[10]);
    expect(types()).toContain('ticked');
  });

  it('remembers what was done on a list after it is deleted', () => {
    tickOff(3);
    const { points } = refreshRewards();
    lists().deleteList(id);
    expect(refreshRewards().counts.ticks).toBe(3);
    expect(refreshRewards().points).toBeGreaterThanOrEqual(points);
  });
});

describe('announcing', () => {
  it('does nothing during the tick itself, then offers what was earned', async () => {
    const { result } = await renderHook(() => ({ pending: usePendingUnlocks(), ticks: useRewards((s) => s.counts.ticks) }));
    lists().tick(id, items[0]);
    expect(result.current.ticks).toBe(0);
    await act(settle);
    expect(result.current.ticks).toBe(1);
    expect(result.current.pending.map((unlock) => unlock.id)).toContain('badge:wet-ink:1');
  });

  it('forgets an unlock undone before it was seen, and keeps one that was', async () => {
    const { result } = await renderHook(() => usePendingUnlocks());
    const has = (unlock: string) => result.current.some((one) => one.id === unlock);
    await act(async () => { lists().tick(id, items[0]); await settle(); });
    expect(has('badge:wet-ink:1')).toBe(true);
    await act(async () => { lists().untick(id, items[0]); await settle(); });
    expect(has('badge:wet-ink:1')).toBe(false);
    await act(async () => { lists().tick(id, items[0]); await settle(); });
    await act(async () => { rewards().acknowledge(['badge:wet-ink:1']); await settle(); });
    expect(has('badge:wet-ink:1')).toBe(false);
    lists().untick(id, items[0]);
    expect(refreshRewards().badges[0]).toMatchObject({ id: 'wet-ink', tier: 1 });
  });

  it('acknowledges what an unlock covers, and nothing it was not given', async () => {
    tickOff(12);
    await settle();
    rewards().acknowledge(['level:4', 'avatar:phoenix-in-cardigan']);
    expect(rewards().announced).not.toContain('avatar:phoenix-in-cardigan');
    const level = refreshRewards().level.level;
    rewards().acknowledge([`level:${level}`]);
    expect(rewards().announced).toEqual(expect.arrayContaining([`level:${level}`, 'level:2']));
  });
});

describe('titles and avatars', () => {
  it('refuses locked and unknown ones', () => {
    expect(rewards().chooseTitle('completist')).toBe(false);
    expect(rewards().chooseAvatar('phoenix-in-cardigan')).toBe(false);
    expect(rewards().chooseAvatar('nope')).toBe(false);
    expect(rewards()).toMatchObject({ titleId: DEFAULT_TITLE, avatarId: DEFAULT_AVATAR });
  });

  it('accepts one the moment it is earned, and never takes it off again', () => {
    expect(rewards().chooseAvatar('owl-with-popcorn')).toBe(false);
    tickOff(10);
    expect(rewards().chooseAvatar('owl-with-popcorn')).toBe(true);
    items.slice(0, 10).forEach((item) => lists().untick(id, item));
    expect(refreshRewards().avatars).toContain('owl-with-popcorn');
    expect(rewards().avatarId).toBe('owl-with-popcorn');
  });
});

describe('quests', () => {
  const only = (quest: Partial<Quest>) => {
    refreshRewards();
    const [first, ...rest] = rewards().quests;
    useRewardsStore.setState({ quests: [{ ...first, goal: 1, itemIds: undefined, collectionId: undefined, ...quest }, ...rest] });
  };

  it('offers three, keeps them all week and writes them out', async () => {
    const { result } = await renderHook(() => useWeeklyQuests());
    expect(result.current).toHaveLength(3);
    const before = rewards().quests;
    tickOff(2);
    refreshRewards();
    expect(rewards().quests).toBe(before);
    result.current.forEach(({ text }) => expect(text).toMatch(/\.$/));
  });

  it('notes a finished quest once', () => {
    only({ id: 'mine', kind: 'tick-any' });
    tickOff(3);
    const finished = rewards().log.events.filter((event) => event.type === 'completed-quest' && event.questId === 'mine');
    expect(finished).toHaveLength(1);
  });

  it('replaces a quest whose list has gone', () => {
    only({ id: 'mine', kind: 'tick-from-list', collectionId: id });
    lists().deleteList(id);
    refreshRewards();
    expect(rewards().quests).toHaveLength(3);
    expect(rewards().quests.some((quest) => quest.collectionId === id)).toBe(false);
  });
});

it('reviews the year from what is on the lists now', async () => {
  tickOff(4);
  refreshRewards();
  const { result } = await renderHook(() => useYearInReview(new Date().getFullYear()));
  expect(result.current).toMatchObject({ total: 4, previousTotal: 0 });
});

it('takes social counts and keeps the ones it is not given', () => {
  rewards().setSocial({ friends: 5, comments: 1 });
  rewards().setSocial({ comments: 2, groupLists: NaN });
  expect(rewards().social).toEqual({ friends: 5, comments: 2 });
  expect(refreshRewards().badges.find((badge) => badge.id === 'plus-one')?.tier).toBe(2);
});

describe('saving', () => {
  const relaunchWith = async (state: unknown) => {
    await settle();
    await AsyncStorage.setItem(REWARDS_STORAGE_KEY, JSON.stringify({ state, version: 1 }));
    await useRewardsStore.persist.rehydrate();
  };

  it('writes the log and choices, never the worked-out state', async () => {
    tickOff(1);
    await settle();
    const saved = JSON.parse((await AsyncStorage.getItem(REWARDS_STORAGE_KEY))!);
    expect(Object.keys(saved.state).sort()).toEqual(['announced', 'avatarId', 'countExamples', 'counted', 'kept', 'log', 'quests', 'seed', 'social', 'started', 'titleId']);
    await relaunchWith(saved.state);
    expect(types()).toContain('ticked');
  });

  it.each([[null], [{ log: 5, kept: 'x', announced: {} }], [{ log: { summary: { weeks: 4 }, events: [null, { type: 'x' }] } }]])(
    'survives damaged data: %j',
    async (state) => {
      await relaunchWith(state);
      expect(() => refreshRewards()).not.toThrow();
      expect(Array.isArray(rewards().announced)).toBe(true);
    },
  );

  it('forgets everything on reset and announces nothing afterwards', async () => {
    tickOff(10);
    rewards().chooseAvatar('owl-with-popcorn');
    lists().deleteList(id);
    resetRewards();
    const { result } = await renderHook(() => usePendingUnlocks());
    expect(rewards()).toMatchObject({ avatarId: DEFAULT_AVATAR, kept: {}, started: true });
    expect(rewards().log.events).toEqual([]);
    expect(refreshRewards().points).toBe(0);
    expect(result.current).toEqual([]);
  });
});
