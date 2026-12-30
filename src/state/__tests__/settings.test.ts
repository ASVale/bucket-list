import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_REMINDER_SETTINGS } from '@/core';

import { sampleCollections } from '@/data/sample';

import { useSettings } from '../settings';
import { useStore } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useSettings.getState();
const SAMPLES = sampleCollections.map(({ id }) => id);
const STARTING = { ...DEFAULT_REMINDER_SETTINGS, muted: SAMPLES };
beforeEach(() => s().reset());

it('starts with everything off', () => {
  expect(s().reminders.enabled).toBe(false);
  expect(s().reminders.weeklyStreak).toBe(false);
});

it('changes one choice at a time and refuses times that are not times', () => {
  s().setReminders({ enabled: true });
  s().setReminders({ quietHours: { from: '23:00' } });
  s().setReminders({ quietHours: { to: '7am' } });
  expect(s().reminders).toEqual({
    ...STARTING,
    enabled: true,
    quietHours: { on: true, from: '23:00', to: '08:00' },
  });
});

it('mutes and unmutes a list', () => {
  s().setMuted('mine', true);
  s().setMuted('mine', true);
  expect(s().reminders.muted).toEqual([...SAMPLES, 'mine']);
  s().setMuted('mine', false);
  expect(s().reminders.muted).toEqual(SAMPLES);
});

describe('sample lists', () => {
  const lists = () => useStore.getState();
  const isQuiet = (id: string) => s().reminders.muted.includes(id);
  const reload = () => useSettings.persist.rehydrate();
  const [job, other] = sampleCollections.find(({ id }) => id === 'diy')!.items;
  beforeEach(() => lists().eraseAll());

  it('keep quiet until the person puts a date on one, and then only that one rings', async () => {
    expect(SAMPLES.every(isQuiet)).toBe(true);
    lists().setDue('diy', job.id, 'not a date');
    lists().clearDue('diy', job.id);
    expect(isQuiet('diy')).toBe(true);
    lists().setDue('diy', other.id, '2099-01-01');
    expect(s().reminders.muted).toEqual(SAMPLES.filter((id) => id !== 'diy'));
    await reload();
    expect(s().reminders.muted).toEqual(SAMPLES.filter((id) => id !== 'diy'));
  });

  it('stay as the person set them, whatever is dated afterwards', async () => {
    s().setMuted('films', false);
    s().setMuted('diy', false);
    s().setMuted('diy', true);
    lists().setDue('diy', other.id, '2099-01-01');
    await reload();
    expect([isQuiet('films'), isQuiet('diy')]).toEqual([false, true]);
  });

  it('are quiet again once put back as they shipped', () => {
    lists().setDue('diy', other.id, '2099-01-01');
    lists().resetSample();
    expect(SAMPLES.every(isQuiet)).toBe(true);
  });

  it('leave lists the person made ringing from the start', () => {
    const id = lists().createList({
      title: 'Jobs', kind: 'queue', formId: 'plain', ranked: true,
      wording: { done: 'done', todo: 'to do', noun: 'job' }, items: ['Paint'],
    })!;
    expect(isQuiet(id)).toBe(false);
    s().setMuted(id, true);
    lists().setDue(id, lists().trackers[id].queue[0], '2099-01-01');
    expect(isQuiet(id)).toBe(true);
  });

  it.each([[true, false], [false, true]])(
    'from before this rule, with reminders on: %s, are quiet: %s',
    async (enabled, quiet) => {
      const saved = { state: { reminders: { enabled, muted: ['films'] } }, version: 1 };
      await AsyncStorage.setItem('bucket-list/settings', JSON.stringify(saved));
      await reload();
      expect([isQuiet('diy'), isQuiet('films')]).toEqual([quiet, true]);
    },
  );
});

it('fills in choices that were not there when it was saved', async () => {
  const saved = { state: { reminders: { enabled: true, quietHours: { on: false } } }, version: 2 };
  await AsyncStorage.setItem('bucket-list/settings', JSON.stringify(saved));
  await useSettings.persist.rehydrate();
  expect(s().hydrated).toBe(true);
  expect(s().reminders).toEqual({
    ...STARTING,
    enabled: true,
    quietHours: { ...DEFAULT_REMINDER_SETTINGS.quietHours, on: false },
  });
});

it('keeps knocks on and lists in their own order until told otherwise', async () => {
  expect([s().haptics, s().openingSort]).toEqual([true, 'rank']);
  s().setHaptics(false);
  s().setOpeningSort('az');
  await useSettings.persist.rehydrate();
  expect([s().haptics, s().openingSort]).toEqual([false, 'az']);
  s().reset();
  expect([s().haptics, s().openingSort]).toEqual([true, 'rank']);
});

it('ignores a saved order or switch that makes no sense', async () => {
  const saved = { state: { haptics: 'yes', openingSort: 'due' }, version: 2 };
  await AsyncStorage.setItem('bucket-list/settings', JSON.stringify(saved));
  await useSettings.persist.rehydrate();
  expect([s().haptics, s().openingSort]).toEqual([true, 'rank']);
});
