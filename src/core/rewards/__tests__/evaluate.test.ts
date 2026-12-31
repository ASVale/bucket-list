import { sampleCollections, sampleSeeds } from '@/data/sample';

import { addItem, createTracker, setNote, tick, untick } from '../../tracker';
import type { Collection, Tracker } from '../../types';
import { doneAt, doneDaily, evaluateLists, logOf, LONDON, makeList, ms, NOW, tierOf } from '../__fixtures__/lists';
import { AVATARS, TITLES } from '../catalogue';
import { diff, evaluate, pending, toAnnounce, unlockId } from '../evaluate';
import type { RewardEvent, RewardsState } from '../types';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

const noun = (word: string) => ({ wording: { done: 'done', todo: 'to do', noun: word } });
const awardIn = (state: RewardsState, id: string) => state.awards.find((award) => award.id === id)!;
const empty = evaluateLists([]);

/** A badge on one list of `items`, all done one a day. */
const tierFor = (badgeId: string, items: Parameters<typeof makeList>[1], overrides: Partial<Collection>) => {
  const list = makeList('l', items, overrides);
  return tierOf(evaluateLists([[list, doneDaily(list, list.items.length, '2025-01-01')]]), badgeId);
};

describe('evaluate: the basics', () => {
  it('starts from nothing', () => {
    expect(empty).toMatchObject({ points: 0, unlocks: [], level: { level: 1 }, titles: ['pencil-holder'] });
    expect(empty.avatars).toHaveLength(8);
    expect(empty.badges.every(({ tier }) => tier === 0)).toBe(true);
  });

  it('adds up to its breakdown', () => {
    const list = makeList('l', 5);
    const state = evaluateLists([[list, doneDaily(list, 5, '2026-01-01', { sentiment: 'loved', note: 'Good' })]]);
    expect(state.breakdown).toMatchObject({ ticks: 50, ratings: 20, notes: 25, finishedLists: 35 });
    expect(state.points).toBe(130);
    expect(state.counts).toMatchObject({ ticks: 5, ratings: 5, notes: 5, listsStarted: 1, listsFinished: 1 });
  });

  it('is plain JSON, and the same every time', () => {
    const pairs = sampleCollections.map((c): [Collection, Tracker] => [c, createTracker(c, sampleSeeds[c.id])]);
    const state = evaluateLists(pairs);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    expect(evaluateLists(pairs)).toEqual(state);
  });

  it('gives exactly the points back when a tick is undone', () => {
    const list = makeList('l', 5);
    const before = doneDaily(list, 2, '2026-01-01');
    const after = untick(tick(before, 'l-4', NOW), 'l-4');
    expect(evaluateLists([[list, after]]).points).toBe(evaluateLists([[list, before]]).points);
  });

  it('pays less for filling in fifty at once than for doing fifty, but well', () => {
    const list = makeList('l', 60);
    const atOnce = evaluateLists([[list, doneAt(list, Array(50).fill('2026-01-01T12:00:00Z'))]]);
    const overTime = evaluateLists([[list, doneDaily(list, 50, '2026-01-01')]]);
    expect(atOnce.points).toBe(220);
    expect(overTime.points).toBe(500);
    expect(atOnce.level.level).toBeGreaterThanOrEqual(3);
  });

  it('goes by when ticks were recorded, so spreading out the dates gains nothing', () => {
    const list = makeList('l', 60);
    const log = logOf(...list.items.slice(0, 50).map((item): RewardEvent => ({
      type: 'ticked', at: ms('2026-06-01T12:00:00Z'), collectionId: 'l', itemId: item.id,
    })));
    expect(evaluateLists([[list, doneDaily(list, 50, '2020-01-01')]], { log }).points).toBe(220);
  });

  it('copes with missing, broken and future dates', () => {
    const list = makeList('l', 4);
    const tracker = doneAt(list, ['nonsense', '2126-01-01T00:00:00Z', '2026-01-05T12:00:00Z']);
    delete tracker.entries['l-2'].doneAt;
    const state = evaluateLists([[list, tracker]]);
    expect(state.counts.ticks).toBe(3);
    expect(state.badges.every(({ tiers }) => tiers.every(({ earnedAt }) => !earnedAt || earnedAt <= NOW.getTime()))).toBe(true);
  });

  it('counts dates when they fell: a badge keeps its own history', () => {
    const list = makeList('l', 20);
    const state = evaluateLists([[list, doneDaily(list, 12, '2019-03-01')]]);
    const [first] = state.badges.find(({ id }) => id === 'well-stamped')!.tiers;
    expect(first).toMatchObject({ earned: true, earnedAt: ms('2019-03-10T12:00:00Z') });
  });
});

describe('evaluate: lists', () => {
  it('finishes sets, queues and journeys but never a list that only grows', () => {
    const finished = (kind: Collection['kind']) => {
      const list = makeList('l', 5, { kind });
      return evaluateLists([[list, doneDaily(list, 5, '2026-01-01')]]).counts.listsFinished;
    };
    expect(['set', 'queue', 'journey', 'record', 'checklist'].map((k) => finished(k as Collection['kind']))).toEqual([1, 1, 1, 0, 0]);
  });

  it('keeps a list finished when more is added later', () => {
    const list = makeList('l', 5);
    const tracker = addItem(doneDaily(list, 5, '2026-01-01'), { id: 'new', title: 'New' });
    const log = logOf({ type: 'completed-list', at: ms('2026-01-05T12:00:00Z'), collectionId: 'l', count: 5 });
    expect(evaluateLists([[list, tracker]]).counts.listsFinished).toBe(0);
    expect(evaluateLists([[list, tracker]], { log }).counts.listsFinished).toBe(1);
  });

  it('keeps what was done on a list since deleted', () => {
    const at = ms('2026-06-01T12:00:00Z');
    const log = logOf(
      ...['a', 'b', 'c'].map((itemId): RewardEvent => ({ type: 'ticked', at, collectionId: 'gone', itemId })),
      { type: 'completed-list', at, collectionId: 'gone', count: 3 },
    );
    const state = evaluateLists([], { log });
    expect(state.points).toBe(30 + 31);
    expect(state.counts).toMatchObject({ ticks: 3, listsStarted: 1, listsFinished: 1 });
    expect(state.badges[0].tiers[0].earnedAt).toBe(at);
  });

  it('leaves checklists out of the count but lets them keep a streak', () => {
    const list = makeList('shop', 5, { kind: 'checklist' });
    const state = evaluateLists([[list, doneAt(list, ['2026-12-28T09:00:00Z'])]]);
    expect(state.counts.ticks).toBe(0);
    expect(state.points).toBe(0);
    expect(state.streak).toMatchObject({ current: 1, thisWeek: true });
  });

  it('sees a finished section, and a whole division only for grounds', () => {
    const items = Array.from({ length: 15 }, (_, i) => ({ group: i < 12 ? 'League One' : 'League Two' }));
    const grounds = makeList('g', items, noun('ground'));
    const pubs = makeList('p', items, noun('pub'));
    expect(tierOf(evaluateLists([[grounds, doneDaily(grounds, 12, '2025-01-01')]]), 'whole-division')).toBe(1);
    expect(tierOf(evaluateLists([[grounds, doneDaily(grounds, 11, '2025-01-01')]]), 'whole-division')).toBe(0);
    const onPubs = evaluateLists([[pubs, doneDaily(pubs, 12, '2025-01-01')]]);
    expect(tierOf(onPubs, 'whole-division')).toBe(0);
    expect(tierOf(onPubs, 'section-closed')).toBe(1);
  });

  it('gives an award for a set of fifty, but not a queue of fifty', () => {
    const list = makeList('l', 50);
    const queue = { ...list, kind: 'queue' as const };
    const tracker = doneDaily(list, 50, '2025-01-01');
    expect(awardIn(evaluateLists([[list, tracker]]), 'the-complete-set').earned).toBe(true);
    expect(awardIn(evaluateLists([[queue, tracker]]), 'the-complete-set').earned).toBe(false);
  });

  it('winces when one thing is left of twenty', () => {
    const list = makeList('l', 20);
    expect(tierOf(evaluateLists([[list, doneDaily(list, 19, '2025-01-01')]]), 'so-close-it-hurts')).toBe(1);
  });

  it('counts things the user typed in', () => {
    const list = makeList('l', 0);
    const tracker = tick(addItem(createTracker(list), { id: 'mine', title: 'Mine' }), 'mine', NOW);
    expect(tierOf(evaluateLists([[list, tracker]]), 'own-handwriting')).toBe(1);
  });
});

describe('evaluate: badges read from traits', () => {
  it.each<[string, Parameters<typeof makeList>[1], string, number]>([
    ['passport-control', 25, 'country', 2],
    ['groundhopper', 92, 'ground', 4],
    ['stub-collector', 10, 'film', 1],
    ['spine-cracker', 5, 'book', 1],
    ['numb-behind', [{ facts: { minutes: 180 } }], 'film', 1],
    ['numb-behind', [{ facts: { minutes: 179 } }], 'film', 0],
    ['numb-behind', [{ facts: { minutes: 210 } }], 'recipe', 0],
    ['low-and-slow', [{ facts: { minutes: 210 } }], 'recipe', 1],
    ['before-your-time', [{ facts: { year: 1942 } }], 'film', 1],
    ['goosebumps', [{ facts: { tempC: 9.5 } }], 'swim', 1],
    ['goosebumps', [{ facts: { tempC: 10 } }], 'swim', 0],
    ['doorstop', [{ facts: { pages: 900 } }], 'book', 1],
    ['thin-air', [{ facts: { heightM: 1085 } }], 'mountain', 1],
    ['glass-of-milk', Array(5).fill({ tags: ['spicy'] }), 'recipe', 1],
    ['every-kind-of-wet', ['lake', 'sea', 'lido', 'pond'].map((kind) => ({ facts: { kind } })), 'water', 1],
    ['every-kind-of-wet', ['lake', 'sea', 'sea', 'lake'].map((kind) => ({ facts: { kind } })), 'water', 0],
    ['every-corner', ['Africa', 'Asia', 'Europe'].map((group) => ({ group })), 'country', 1],
    ['below-the-fold', [{ lat: -33.9 }], 'anything', 1],
    ['bring-a-blanket', [{ lat: 69.6 }], 'anything', 1],
    ['bring-a-blanket', [{ lat: 60 }], 'anything', 0],
  ])('%s: %j as a %s gives tier %i', (badgeId, items, word, tier) => {
    expect(tierFor(badgeId, items, noun(word))).toBe(tier);
  });

  it('counts the same country on two lists once', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({ title: `Country ${i}` }));
    const [a, b] = ['a', 'b'].map((id) => makeList(id, items, noun('country')));
    const state = evaluateLists([[a, doneDaily(a, 6, '2025-01-01')], [b, doneDaily(b, 6, '2025-02-01')]]);
    expect(state.badges.find(({ id }) => id === 'passport-control')!.value).toBe(6);
    expect(state.counts.ticks).toBe(12);
  });
});

describe('evaluate: opinions, people and the calendar', () => {
  const tierWith = (badgeId: string, times: string[], timeZone = LONDON) => {
    const list = makeList('l', times.length);
    return tierOf(evaluateLists([[list, doneAt(list, times)]], { timeZone }), badgeId);
  };

  it.each([
    ['two-birds', ['2026-01-01T10:00:00Z', '2026-01-01T15:00:00Z'], 1],
    ['two-birds', ['2026-01-01T10:00:00Z', '2026-01-02T10:00:00Z'], 0],
    ['dew-on-the-boots', ['2026-01-05T06:30:00Z'], 1],
    ['dew-on-the-boots', ['2026-07-05T06:30:00Z'], 0],
    ['midnight-oil', ['2026-01-05T01:30:00Z'], 1],
    ['the-extra-day', ['2024-02-29T12:00:00Z'], 1],
    ['turned-over-a-leaf', ['2026-01-01T12:00:00Z'], 1],
    ['many-happy-returns', ['2024-05-06T12:00:00Z', '2026-05-06T18:00:00Z'], 1],
    ['many-happy-returns', ['2024-05-06T12:00:00Z', '2026-05-07T18:00:00Z'], 0],
    ['where-were-we', ['2026-01-01T12:00:00Z', '2026-03-02T12:00:00Z'], 1],
    ['where-were-we', ['2026-01-01T12:00:00Z', '2026-03-01T12:00:00Z'], 0],
  ])('%s for %j: %i', (badgeId, times, tier) => {
    expect(tierWith(badgeId, times)).toBe(tier);
  });

  it('does not take a date without a time for the small hours', () => {
    expect(tierWith('midnight-oil', ['2026-01-05T00:00:00Z'])).toBe(0);
    expect(tierWith('midnight-oil', ['2026-07-04T23:00:00Z'])).toBe(0);
    expect(tierWith('midnight-oil', ['2026-07-05T00:00:00Z'])).toBe(0);
  });

  it('goes by the time zone it is given', () => {
    expect(tierWith('dew-on-the-boots', ['2026-01-05T11:00:00Z'], 'America/New_York')).toBe(1);
  });

  it('needs every month of the same year, and shows this year’s progress', () => {
    const months = Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}-10T12:00:00Z`);
    expect(tierWith('something-for-every-page', months)).toBe(1);
    expect(tierWith('something-for-every-page', [...months.slice(1), '2026-01-10T12:00:00Z'])).toBe(0);
    const list = makeList('l', 2);
    const state = evaluateLists([[list, doneAt(list, ['2026-02-01T12:00:00Z', '2026-03-01T12:00:00Z'])]]);
    expect(state.badges.find(({ id }) => id === 'something-for-every-page')!.value).toBe(2);
  });

  it('sees three lists in one day', () => {
    const lists = ['a', 'b', 'c'].map((id) => makeList(id, 1));
    const state = evaluateLists(lists.map((l) => [l, doneAt(l, ['2026-01-05T12:00:00Z'])]));
    expect(tierOf(state, 'hat-trick')).toBe(1);
  });

  it('reads ratings and notes', () => {
    const list = makeList('l', 15);
    const verdicts = ['loved', 'liked', 'meh'] as const;
    let tracker = createTracker(list, {
      done: list.items.map((item, i) => ({ itemId: item.id, doneAt: '2026-01-05T12:00:00Z', sentiment: verdicts[i % 3] })),
    });
    tracker = setNote(tracker, 'l-0', 'x'.repeat(280));
    const state = evaluateLists([[list, tracker]]);
    expect(tierOf(state, 'balanced-palate')).toBe(1);
    expect(tierOf(state, 'the-critic')).toBe(1);
    expect(tierOf(state, 'ran-out-of-margin')).toBe(1);
  });

  it('does not pay for a note on something not done yet', () => {
    const list = makeList('l', 2);
    expect(evaluateLists([[list, setNote(createTracker(list), 'l-0', 'Soon')]]).points).toBe(0);
  });

  it('takes social counts, which give badges but no points', () => {
    const state = evaluateLists([], { social: { friends: 5, groupLists: 1, comments: 1, savedByOthers: 500 } });
    expect(tierOf(state, 'plus-one')).toBe(2);
    expect(tierOf(state, 'group-effort')).toBe(1);
    expect(awardIn(state, 'standard-reference').earned).toBe(true);
    expect(state.points).toBe(0);
  });

  it('scores picks, met dates, checklists and quests from the log', () => {
    const at = ms('2026-06-01T12:00:00Z');
    const log = logOf(
      { type: 'took-randomiser-pick', at, collectionId: 'c', itemId: 'a' },
      { type: 'met-due-date', at, collectionId: 'c', itemId: 'a', daysEarly: 31 },
      { type: 'completed-list', at, collectionId: 's', count: 5, repeat: true },
      { type: 'completed-quest', at, questId: 'q', week: 1 },
      { type: 'created-list', at, collectionId: 'c' },
      { type: 'made-friend', at },
    );
    const state = evaluateLists([], { log });
    expect(state.breakdown).toMatchObject({ picks: 5, dueDates: 5, checklists: 10, quests: 10 });
    expect(state.points).toBe(30);
    expect(tierOf(state, 'well-ahead')).toBe(1);
    expect(tierOf(state, 'blank-page-cure')).toBe(1);
  });

  it('gives the year-long award for a year of weeks', () => {
    const list = makeList('l', 52, { kind: 'record' });
    const start = ms('2025-01-06T12:00:00Z');
    const weekly = doneAt(list, list.items.map((_, i) => new Date(start + i * 7 * 86_400_000).toISOString()));
    const state = evaluateLists([[list, weekly]]);
    expect(state.streak).toMatchObject({ current: 0, longest: 52 });
    expect(awardIn(state, 'the-long-haul')).toMatchObject({ earned: true, value: 0 });
  });
});

describe('titles, avatars and keeping things', () => {
  const list = makeList('l', 10, noun('film'));
  const ten = evaluateLists([[list, doneDaily(list, 10, '2026-01-01')]]);

  it('opens an avatar with its badge', () => {
    expect(ten.avatars).toContain('owl-with-popcorn');
    expect(empty.avatars).not.toContain('owl-with-popcorn');
    expect(ten.unlocks.find(({ id }) => id === 'avatar:owl-with-popcorn')?.how).toBe('Comes with Stub Collector I.');
  });

  it('does not list free ones as earned', () => {
    const free = new Set([...TITLES, ...AVATARS].filter(({ rule }) => rule.by === 'free').map(({ id }) => id));
    expect(ten.unlocks.some(({ refId }) => free.has(refId))).toBe(false);
  });

  it('keeps what the user has already been given', () => {
    const at = ms('2026-02-01T12:00:00Z');
    const state = evaluateLists([], {
      kept: { [unlockId.badge('well-stamped', 2)]: at, [unlockId.avatar('cat-on-barstool')]: at, 'award:the-long-haul': at },
    });
    const badge = state.badges.find(({ id }) => id === 'well-stamped')!;
    expect(badge.tier).toBe(2);
    expect(badge.tiers.map(({ earned }) => earned)).toEqual([true, true, false]);
    expect(badge.tiers[1].earnedAt).toBe(at);
    expect(state.avatars).toContain('cat-on-barstool');
    expect(state.titles).toContain('the-long-hauler');
    expect(state.points).toBe(0);
  });
});

describe('diff, pending and toAnnounce', () => {
  const list = makeList('l', 60);
  const at = (count: number) => evaluateLists([[list, doneDaily(list, count, '2026-01-02')]]);

  it('says nothing when nothing is new', () => {
    expect(diff(at(5), at(5))).toEqual([]);
    expect(diff(at(5), at(4))).toEqual([]);
  });

  it('announces the first tick', () => {
    expect(diff(empty, at(1)).map(({ id }) => id)).toEqual(['badge:wet-ink:1']);
  });

  it('rolls tiers and levels passed over into one announcement each', () => {
    const news = diff(empty, at(50));
    const stamped = news.find(({ refId }) => refId === 'well-stamped')!;
    expect(stamped).toMatchObject({ id: 'badge:well-stamped:2', name: 'Well Stamped II', covers: ['badge:well-stamped:1'] });
    const levels = news.filter(({ kind }) => kind === 'level');
    expect(levels).toHaveLength(1);
    expect(levels[0].covers).toHaveLength(Number(levels[0].refId) - 2);
  });

  it('puts awards first, then badges by rarity, the level, and what they opened', () => {
    const news = diff(empty, at(60));
    const order = ['award', 'badge', 'level', 'title', 'avatar'];
    const kinds = news.map(({ kind }) => order.indexOf(kind));
    expect(kinds).toEqual([...kinds].sort((a, b) => a - b));
    expect(news[0].id).toBe('award:the-complete-set');
    const rarities = news.filter(({ kind }) => kind === 'badge').map(({ rarity }) => ['rare', 'scarce', 'uncommon', 'common'].indexOf(rarity));
    expect(rarities).toEqual([...rarities].sort((a, b) => a - b));
  });

  it('leaves out what has been announced', () => {
    const state = at(10);
    expect(pending(state, new Set(state.unlocks.map(({ id }) => id)))).toEqual([]);
    expect(toAnnounce(state.unlocks)).toEqual(pending(state, new Set()));
  });

  it('gives every unlock a unique id', () => {
    const ids = at(60).unlocks.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

it('evaluates 20 lists of 200 things quickly', () => {
  const words = ['film', 'book', 'country', 'ground', 'pub', 'swim', 'recipe', 'album', 'walk', 'gift'];
  const pairs = Array.from({ length: 20 }, (_, n): [Collection, Tracker] => {
    const big = makeList(`l${n}`, Array.from({ length: 200 }, (_, i) => ({
      group: `Section ${i % 8}`, tags: ['spicy'], lat: i / 3, facts: { minutes: i, year: 1900 + i, tempC: i / 10 },
    })), noun(words[n % 10]));
    return [big, doneDaily(big, 150, `20${10 + (n % 14)}-01-01`, { sentiment: 'loved', note: 'Lovely' })];
  });
  const input = {
    collections: pairs.map(([c]) => c),
    trackers: Object.fromEntries(pairs.map(([c, t]) => [c.id, t])),
    now: NOW,
    timeZone: LONDON,
  };
  evaluate(input);
  const runs = Array.from({ length: 15 }, () => {
    const start = performance.now();
    evaluate(input);
    return performance.now() - start;
  }).sort((a, b) => a - b);
  // About 5 ms outside Jest. The best run, loosely limited: test machines are busy.
  expect(runs[0]).toBeLessThan(75);
});
