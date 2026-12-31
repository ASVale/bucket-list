/* eslint-disable @typescript-eslint/no-require-imports -- a mock is loaded where it is made */
/** The app as it ships: no list has a due date, whatever was saved before, and nothing nags. */
import { act, renderHook } from '@testing-library/react-native';

import { flags } from '@/config/flags';
import { createTracker, DEFAULT_REMINDER_SETTINGS, planReminders, timelineOf, toViews } from '@/core';
import { guessColumns, blankTemplate, OFFERED } from '@/core/import';
import { badgeById, BADGES } from '@/core/rewards';
import { weeklyQuests } from '@/core/rewards/quests';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { peopleOf } from '@/forms/parcel-pile/rows';
import { wantedWords } from '@/forms/parcel-pile/PileHead';

import { connectRewards, useRewardsStore } from '../rewards';
import { useStore } from '../store';
import { useList, useUpcoming } from '../useList';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@shopify/react-native-skia', () => require('@/forms/testing').drawsNothing());

const s = () => useStore.getState();
let id: string;
let one: string;

beforeEach(() => {
  s().eraseAll();
  useStore.setState({ hydrated: true });
  id = s().createList({
    title: 'Jobs', kind: 'queue', formId: 'plain', ranked: true,
    wording: { done: 'done', todo: 'to do', noun: 'job' }, items: ['one', 'two', 'three'],
  })!;
  one = s().trackers[id].queue[0];
  s().setDue(id, one, '2020-01-01');
  s().setTarget(id, '2098-01-01');
});

it('is how the app ships', () => expect(flags.dueDates).toBe(false));

it('shows nothing of a date saved before, and keeps it', async () => {
  const { result } = await renderHook(() => useList(id));
  expect(result.current).toMatchObject({ dated: [], pace: null });
  for (const item of result.current!.items) {
    expect(item).not.toHaveProperty('dueOn');
    expect(item).not.toHaveProperty('due');
  }
  expect(timelineOf(s().trackers[id], s().lists[id]).months).toEqual([]);
  expect(s().trackers[id].entries[one].due).toEqual({ on: '2020-01-01' });
  expect(s().trackers[id].target?.finishBy).toBe('2098-01-01');
});

it('has nothing coming up on the home screen, the example lists included', async () => {
  const { result } = await renderHook(() => useUpcoming());
  expect(Object.values(result.current).flat().filter(Boolean)).toEqual([]);
  for (const collection of sampleCollections) {
    const views = toViews(collection, createTracker(collection, sampleSeeds[collection.id]), { now: new Date() });
    expect(views.filter((view) => view.dueOn || view.due)).toEqual([]);
  }
});

it('plans no reminder about it', () => {
  const settings = { ...DEFAULT_REMINDER_SETTINGS, enabled: true };
  expect(planReminders({ collections: [s().lists[id]], trackers: s().trackers, settings, now: new Date('2019-12-01T12:00:00Z') })).toEqual([]);
});

it('neither sets nor rewards being on time', async () => {
  s().setDue(id, one, '2098-01-01');
  useRewardsStore.setState({ hydrated: true });
  const stop = connectRewards(useStore);
  await act(async () => s().tick(id, one));
  const types = useRewardsStore.getState().log.events.map(({ type }) => type);
  stop();
  expect(types).toContain('ticked');
  expect(types).not.toContain('met-due-date');
  expect(BADGES.some(({ family }) => family === 'dates')).toBe(false);
  // One earned before still has its name.
  expect(badgeById('in-good-time')?.name).toBe('In Good Time');
  for (let week = 0; week < 40; week++) {
    const now = new Date(Date.UTC(2027, 0, 4 + week * 7, 12));
    const quests = weeklyQuests({ collections: [s().lists[id]], trackers: s().trackers, now, timeZone: 'Europe/London', seed: 'x' });
    expect(quests.map(({ kind }) => kind)).not.toContain('set-date');
  }
});

it('leaves a column of due dates out of what is brought in, and does not take it for the day things were done', () => {
  const rows = [['Job', 'Due date'], ['Gate', '2027-02-01'], ['Shed', '2027-03-01']].map((cells, index) => ({ number: index + 1, cells }));
  const sheet = { name: 'Jobs', width: 2, rows, rowsOver: 0, columnsOver: false, unanswered: 0, faults: 0, from1904: false };
  expect(guessColumns(sheet, 0).map(({ target }) => target)).toEqual(['title', 'ignore']);
  expect(OFFERED.map(({ id: target }) => target)).not.toContain('due');
  expect(blankTemplate()).not.toMatch(/due/i);
});

it('names the occasion a present is for, without counting down to it', () => {
  const item = { id: 'a', title: 'Scarf', status: 'todo' as const, group: 'Mum', facts: { occasion: 'Birthday', on: '03-09' } };
  const [person] = peopleOf([item], [item], '2026-12-31', true);
  expect(wantedWords(person)).toEqual(['Birthday, 9 March', '']);
});
