import type { Activity } from '@/services/backend/types';

import { dayHeading } from './words';

export type Ticked = Extract<Activity, { kind: 'ticked' }>;

export type Row =
  | { id: string; heading: string }
  /** `more`: what the same person ticked on the same list in the same sitting. */
  | { id: string; entry: Activity; more: Ticked[] };

/** This many in a row, and they are told as one thing. */
const RUN = 3;

/**
 * The feed as it is laid out: a heading when the time changes, and a weekly
 * shop as one entry instead of thirty.
 */
export function gather(feed: readonly Activity[], now: Date): Row[] {
  const rows: Row[] = [];
  let heading = '';
  for (let i = 0; i < feed.length; ) {
    const entry = feed[i];
    const when = dayHeading(entry.at, now);
    if (when !== heading) rows.push({ id: `at ${when}`, heading: when });
    heading = when;
    let end = i + 1;
    if (entry.kind === 'ticked') {
      for (; end < feed.length; end++) {
        const next = feed[end];
        if (next.kind !== 'ticked' || next.person.id !== entry.person.id || next.list.id !== entry.list.id || dayHeading(next.at, now) !== when) break;
      }
    }
    if (end - i >= RUN) {
      rows.push({ id: entry.id, entry, more: feed.slice(i + 1, end) as Ticked[] });
      i = end;
    } else {
      rows.push({ id: entry.id, entry, more: [] });
      i += 1;
    }
  }
  return rows;
}
