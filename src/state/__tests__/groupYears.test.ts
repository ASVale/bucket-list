import { groupWrapped, yearPeriod } from '@/core/wrapped';
import { emptyGroup, GROUPS } from '@/core/wrapped/__fixtures__/groups';
import { NOW, ZONE } from '@/core/wrapped/__fixtures__/people';
import { seasonOf } from '@/core/wrapped/season';
import type { BackendError, GroupMember, GroupProgress, GroupSummary } from '@/services/backend';

import { groupDoneByYear, groupYearAt, groupYearsToOpen, lookAt, type Asked } from '../groupYears';

const at = (day: string) => new Date(`${day}T12:00:00.000Z`);
const got = <T,>(data: T): Asked<T> => ({ data, error: null });
const failed = (kind: 'offline' | 'not-found' | 'not-signed-in'): Asked<never> => ({ data: undefined, error: { kind } as BackendError });
const waiting: Asked<never> = { data: undefined, error: null };

const summary = (myRole: GroupSummary['myRole'], id = 'g'): GroupSummary => ({
  id, name: 'The Sunday lot', myRole, memberCount: 2, invitedBy: null, lists: [],
});
const members: GroupMember[] = [];
const progress = { groupId: 'g' } as GroupProgress;

describe('who may look', () => {
  it.each(['owner', 'member'] as const)('shows it to a joined member (%s)', (role) => {
    expect(lookAt('g', got([summary(role)]), got(members), [got(progress)])).toMatchObject({ status: 'ready', progress: [progress] });
  });

  it('tells an invited person exactly what it tells a stranger, and never the name', () => {
    const invited = lookAt('g', got([summary('invited')]), got(members), [got(progress)]);
    const stranger = lookAt('g', got([summary('owner', 'another')]), got(members), [got(progress)]);
    const nobody = lookAt(undefined, got([]), waiting, null);
    expect(invited).toEqual({ status: 'unavailable', why: 'not-yours' });
    expect(stranger).toEqual(invited);
    expect(nobody).toEqual(invited);
    expect(JSON.stringify(invited)).not.toContain('Sunday');
  });

  it('shuts at once when somebody is signed out or taken out while looking', () => {
    expect(lookAt('g', failed('not-signed-in'), waiting, null)).toEqual({ status: 'unavailable', why: 'not-yours' });
    expect(lookAt('g', got([summary('member')]), failed('not-found'), null)).toEqual({ status: 'unavailable', why: 'not-yours' });
  });

  it('waits for all of it', () => {
    expect(lookAt('g', waiting, waiting, null).status).toBe('loading');
    expect(lookAt('g', got([summary('member')]), waiting, null).status).toBe('loading');
    expect(lookAt('g', got([summary('member')]), got(members), null).status).toBe('loading');
  });

  it('says it could not be read rather than tell a story with a list missing', () => {
    expect(lookAt('g', failed('offline'), waiting, null)).toEqual({ status: 'unavailable', why: 'unread' });
    expect(lookAt('g', got([summary('member')]), got(members), [got(progress), failed('offline')])).toEqual({ status: 'unavailable', why: 'unread' });
  });

  it('keeps an older answer when asking again fails', () => {
    const old = { data: [summary('member')], error: { kind: 'offline' } as BackendError };
    expect(lookAt('g', old, got(members), []).status).toBe('ready');
  });
});

describe('which years', () => {
  it.each(GROUPS.map((group) => [group.id, group] as const))('counts each year as that year’s story does (%s)', (_id, { input }) => {
    const done = groupDoneByYear(input, NOW, ZONE);
    for (const year of [2024, 2025, 2026]) {
      expect([year, done[year] ?? 0]).toEqual([year, groupWrapped({ ...input, period: yearPeriod(year, NOW, ZONE) }).total]);
    }
  });

  it('follows the same season as a person’s own', () => {
    const { input } = emptyGroup;
    const open = (day: string, pastYears: boolean) => {
      const season = seasonOf(at(day), ZONE);
      return groupYearsToOpen(season, groupDoneByYear(input, at(day), ZONE), pastYears);
    };
    // December opens the year being lived, even with nothing in it; the year before is for members of the app.
    expect(open('2026-12-05', false)).toEqual([2026]);
    expect(open('2026-12-05', true)).toEqual([2026, 2025]);
    expect(open('2026-06-05', false)).toEqual([2025]);
    expect(open('2027-01-05', false)).toEqual([]);
  });

  it('lets an address open only a year there is to open', () => {
    const season = seasonOf(at('2026-12-05'), ZONE);
    expect(groupYearAt('2025', season, [2026, 2025])).toEqual({ year: 2025 });
    expect(groupYearAt('2025', season, [2026])).toEqual({ year: 2026 });
    expect(groupYearAt('nonsense', season, [2026])).toEqual({ year: 2026 });
    expect(groupYearAt(undefined, seasonOf(at('2026-11-20'), ZONE), [])).toEqual({ waiting: { year: 2026, daysLeft: 11 } });
  });
});
