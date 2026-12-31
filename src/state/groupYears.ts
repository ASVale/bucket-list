/**
 * Who may look at a group's years, and which years there are. Pure: what the
 * backend answered in, what may be shown out. The hooks are in `wrapped.ts`.
 *
 * Only a member who has joined gets anything. Somebody who was only invited, a
 * stranger with the address, and an address that was never a group's are all
 * told the same thing (`not-yours`), and nothing in it says there is a group.
 */
import { dateOfDay, type TimeZone } from '@/core/rewards/calendar';
import { yearPeriod, type GroupWrappedInput } from '@/core/wrapped';
import { gatherGroup } from '@/core/wrapped/group/gather';
import { yearAsked, yearsToOpen, type Season } from '@/core/wrapped/season';
import type { BackendError, GroupMember, GroupProgress, GroupSummary } from '@/services/backend';

/** Why there is nothing to show: it is not theirs to see, or it could not be fetched just now. */
export type Shut = 'not-yours' | 'unread';

/** Something asked for from the backend: `data` may be an older answer beside a newer `error`. */
export interface Asked<T> {
  data: T | undefined;
  error: BackendError | null;
}

export type GroupLook =
  | { status: 'loading' }
  | { status: 'unavailable'; why: Shut }
  | { status: 'ready'; group: GroupSummary; members: GroupMember[]; progress: GroupProgress[] };

const PASSING: readonly BackendError['kind'][] = ['offline', 'failed', 'rate-limited'];
const whyOf = (error: BackendError): Shut => (PASSING.includes(error.kind) ? 'unread' : 'not-yours');

/** The group, if the person is in it. */
export const joinedGroup = (groups: readonly GroupSummary[] | undefined, groupId: string | undefined): GroupSummary | undefined =>
  groups?.find(({ id, myRole }) => id === groupId && myRole !== 'invited');

/** What may be shown of a group, from the three things asked for. `progress` is null until every list has answered. */
export function lookAt(
  groupId: string | undefined,
  groups: Asked<GroupSummary[]>,
  members: Asked<GroupMember[]>,
  progress: readonly Asked<GroupProgress>[] | null,
): GroupLook {
  if (!groups.data) return groups.error ? { status: 'unavailable', why: whyOf(groups.error) } : { status: 'loading' };
  const group = joinedGroup(groups.data, groupId);
  if (!group) return { status: 'unavailable', why: 'not-yours' };
  if (!members.data) return members.error ? { status: 'unavailable', why: whyOf(members.error) } : { status: 'loading' };
  if (!progress) return { status: 'loading' };
  // One list that cannot be read would make a story that is quietly wrong, so there is none.
  const read = progress.flatMap(({ data }) => (data ? [data] : []));
  if (read.length < progress.length) return { status: 'unavailable', why: 'unread' };
  return { status: 'ready', group, members: members.data, progress: read };
}

type Kept = Pick<GroupWrappedInput, 'group' | 'members' | 'lists'>;

/** How many things the group ticked in each calendar year: each the `total` of that year's story. */
export function groupDoneByYear({ group, members, lists }: Kept, now: Date, timeZone: TimeZone): Record<number, number> {
  const { g } = gatherGroup({ period: yearPeriod(now.getFullYear(), now, timeZone), group, members, lists, now, timeZone });
  const done: Record<number, number> = {};
  for (const { day } of g.ever) {
    if (day > g.today) continue;
    const { year } = dateOfDay(day);
    done[year] = (done[year] ?? 0) + 1;
  }
  return done;
}

/** The years a member can open, newest first: the same rule as for a person's own. */
export const groupYearsToOpen = (season: Season, done: Readonly<Record<number, number>>, pastYears: boolean): number[] =>
  yearsToOpen(season, Object.keys(done).map(Number), pastYears);

/** What an address opens: one of those years, or the wait for the first. */
export function groupYearAt(asked: string | readonly string[] | undefined, season: Season, years: readonly number[]): { year: number } | { waiting?: Season['waiting'] } {
  const year = yearAsked(asked, years);
  return year === null ? { waiting: season.waiting } : { year };
}
