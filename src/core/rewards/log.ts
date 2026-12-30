/**
 * The event log: what happened that a tracker does not remember. It is
 * append-only, holds ids and numbers only, and is kept short by folding old
 * events into a summary. Reading a folded log gives the same totals as reading
 * the whole of it, because folding *is* reading: `digestLog` is the only thing
 * that knows what an event means.
 */
import { dayIndex, weekOfDay, zoneOffset, type TimeZone } from './calendar';
import { POINTS, SCORING_PICKS_A_DAY, SMALLEST_LIST, tickPoints } from './points';
import type { ListMemory, LogSummary, RewardEvent, RewardsLog, TotalId } from './types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A pick counts as kept if the thing is ticked within this long of it. */
const PICK_KEPT_WITHIN = 2 * DAY;
export const WELL_AHEAD_DAYS = 30;

export function emptySummary(): LogSummary {
  return {
    picks: 0,
    picksScored: 0,
    picksKept: 0,
    dueMet: 0,
    dueMetScored: 0,
    dueOnTheDay: 0,
    dueWellAhead: 0,
    datesSet: 0,
    listsCreated: 0,
    listsSaved: 0,
    checklistRuns: 0,
    quests: {},
    weeks: [],
    lists: {},
  };
}

export function emptyLog(): RewardsLog {
  return { summary: emptySummary(), events: [] };
}

/** A tick found in the unfolded part of the log. */
export interface LoggedTick {
  /** When it was first recorded. Re-ticking does not move it. */
  at: number;
  points: number;
  /** False if it has been unticked since. */
  standing: boolean;
  /** Week of the latest tick. */
  week: number;
}

export interface Digest {
  /** Totals over the whole history. */
  summary: LogSummary;
  /** When the unfolded ones happened, oldest first. */
  times: Partial<Record<TotalId, number[]>>;
  /** Unfolded ticks by list, then item. Checklists are left out. */
  ticks: Map<string, Map<string, LoggedTick>>;
}

export function digestLog(log: RewardsLog, timeZone: TimeZone): Digest {
  const offset = zoneOffset(timeZone);
  const summary: LogSummary = {
    ...log.summary,
    quests: { ...log.summary.quests },
    lists: { ...log.summary.lists },
  };
  const weeks = new Set(log.summary.weeks);
  const times: Digest['times'] = {};
  const ticks: Digest['ticks'] = new Map();

  let day = NaN;
  let ticksToday = 0;
  let picksToday = 0;
  let dueToday = 0;
  const onceToday = new Set<string>();
  const openPicks = new Map<string, number>();
  const met = new Map<string, { at: number; daysEarly: number; scored: boolean }>();

  const hit = (total: TotalId, at: number) => (times[total] ??= []).push(at);
  const unhit = (total: TotalId, at: number) => {
    const index = times[total]?.lastIndexOf(at) ?? -1;
    if (index >= 0) times[total]!.splice(index, 1);
  };
  const adjust = (id: string, change: (memory: ListMemory) => ListMemory) => {
    summary.lists[id] = change(summary.lists[id] ?? { ticks: 0, points: 0 });
  };
  const count = (id: string, by: 1 | -1, points: number) =>
    adjust(id, (memory) => ({
      ...memory,
      ticks: Math.max(0, memory.ticks + by),
      points: Math.max(0, memory.points + by * points),
    }));

  for (const event of log.events) {
    const today = dayIndex(event.at, offset);
    if (today !== day) {
      day = today;
      ticksToday = picksToday = dueToday = 0;
      onceToday.clear();
    }
    const itemId = 'itemId' in event ? event.itemId : undefined;
    const key = 'collectionId' in event ? `${event.collectionId}/${itemId ?? ''}` : '';

    switch (event.type) {
      case 'ticked': {
        const week = weekOfDay(day);
        if (event.repeat) {
          weeks.add(week);
          break;
        }
        let list = ticks.get(event.collectionId);
        if (!list) ticks.set(event.collectionId, (list = new Map()));
        const known = list.get(event.itemId);
        if (known?.standing) break;
        if (known) {
          known.standing = true;
          known.week = week;
          count(event.collectionId, 1, known.points);
        } else {
          const points = tickPoints(++ticksToday);
          list.set(event.itemId, { at: event.at, points, standing: true, week });
          count(event.collectionId, 1, points);
        }
        const picked = openPicks.get(key);
        if (picked !== undefined && event.at - picked <= PICK_KEPT_WITHIN) {
          openPicks.delete(key);
          summary.picksKept += 1;
          hit('picks-kept', event.at);
        }
        break;
      }
      case 'unticked': {
        if (event.repeat) break;
        const known = ticks.get(event.collectionId)?.get(event.itemId);
        if (known && !known.standing) break;
        if (known) known.standing = false;
        count(event.collectionId, -1, known?.points ?? POINTS.tick);
        adjust(event.collectionId, ({ ticks: standing, points }) => ({ ticks: standing, points }));
        const due = met.get(key);
        if (due) {
          met.delete(key);
          summary.dueMet -= 1;
          unhit('due-met', due.at);
          if (due.scored) summary.dueMetScored -= 1;
          if (due.daysEarly === 0) {
            summary.dueOnTheDay -= 1;
            unhit('due-on-the-day', due.at);
          }
          if (due.daysEarly >= WELL_AHEAD_DAYS) {
            summary.dueWellAhead -= 1;
            unhit('due-well-ahead', due.at);
          }
        }
        break;
      }
      case 'took-randomiser-pick': {
        openPicks.set(key, event.at);
        // Taking the same pick twice in a day is still one decision.
        if (onceToday.has(`pick ${key}`)) break;
        onceToday.add(`pick ${key}`);
        summary.picks += 1;
        hit('picks', event.at);
        if (++picksToday <= SCORING_PICKS_A_DAY) summary.picksScored += 1;
        break;
      }
      case 'met-due-date': {
        if (met.has(key)) break;
        const scored = ++dueToday <= SCORING_PICKS_A_DAY;
        met.set(key, { at: event.at, daysEarly: event.daysEarly, scored });
        summary.dueMet += 1;
        hit('due-met', event.at);
        if (scored) summary.dueMetScored += 1;
        if (event.daysEarly === 0) {
          summary.dueOnTheDay += 1;
          hit('due-on-the-day', event.at);
        }
        if (event.daysEarly >= WELL_AHEAD_DAYS) {
          summary.dueWellAhead += 1;
          hit('due-well-ahead', event.at);
        }
        break;
      }
      case 'completed-list': {
        if (event.count < SMALLEST_LIST) break;
        if (!event.repeat) {
          adjust(event.collectionId, (memory) => ({ ...memory, finished: event.count }));
        } else if (!onceToday.has(`run ${key}`)) {
          onceToday.add(`run ${key}`);
          summary.checklistRuns += 1;
          hit('checklist-runs', event.at);
        }
        break;
      }
      case 'completed-quest': {
        const done = (summary.quests[event.week] ?? 0) + 1;
        summary.quests[event.week] = done;
        hit('quests', event.at);
        if (done === 3) hit('perfect-weeks', event.at);
        break;
      }
      case 'set-due-date':
        summary.datesSet += 1;
        break;
      case 'created-list':
        summary.listsCreated += 1;
        hit('lists-created', event.at);
        break;
      case 'saved-community-list':
        summary.listsSaved += 1;
        hit('lists-saved', event.at);
        break;
      // The rest matter only to weekly quests, or are read from the trackers.
      case 'rated':
      case 'noted':
      case 'reset-list':
      case 'added-item':
      case 'made-friend':
      case 'commented':
        break;
    }
  }

  for (const list of ticks.values()) {
    for (const tick of list.values()) if (tick.standing) weeks.add(tick.week);
  }
  summary.weeks = [...weeks].sort((a, b) => a - b);
  return { summary, times, ticks };
}

export interface FoldOptions {
  /** Fold down to about this many events. */
  keep?: number;
  /** Never store more than this, even if they are all recent. */
  max?: number;
}

/**
 * Shorten a log that has grown too long. The last fortnight is kept whole
 * (quests need it) unless that alone is over `max`. The cut falls between two
 * days wherever possible so daily limits read the same on both sides. Returns
 * the same object when there is nothing to do.
 */
export function foldLog(
  log: RewardsLog,
  now: Date,
  timeZone: TimeZone,
  { keep = 400, max = 1500 }: FoldOptions = {},
): RewardsLog {
  const { events } = log;
  // Half as much again before folding, so it happens now and then, not each time.
  if (events.length <= keep * 1.5) return log;
  const offset = zoneOffset(timeZone);
  const recent = events.findIndex((event) => event.at >= now.getTime() - 14 * DAY);
  let cut = events.length - keep;
  if (recent >= 0) cut = Math.min(cut, recent);
  const forced = events.length - max;
  cut = Math.max(cut, forced);

  let clean = cut;
  while (
    clean > 0 &&
    dayIndex(events[clean - 1].at, offset) === dayIndex(events[clean]?.at ?? NaN, offset)
  ) {
    clean -= 1;
  }
  if (clean > 0 || forced <= 0) cut = clean;
  if (cut <= 0) return log;
  return {
    summary: digestLog({ summary: log.summary, events: events.slice(0, cut) }, timeZone).summary,
    events: events.slice(cut),
  };
}

const MAX_ID = 100;

/** The fields each event may carry. Anything else is dropped. */
const FIELDS: Record<RewardEvent['type'], { ids: string[]; optional?: string[]; numbers?: string[] }> = {
  ticked: { ids: ['collectionId', 'itemId'] },
  unticked: { ids: ['collectionId', 'itemId'] },
  rated: { ids: ['collectionId', 'itemId'] },
  noted: { ids: ['collectionId', 'itemId'] },
  'took-randomiser-pick': { ids: ['collectionId', 'itemId'] },
  'completed-list': { ids: ['collectionId'], numbers: ['count'] },
  'reset-list': { ids: ['collectionId'] },
  'created-list': { ids: ['collectionId'] },
  'added-item': { ids: ['collectionId', 'itemId'] },
  'saved-community-list': { ids: ['collectionId'] },
  'set-due-date': { ids: ['collectionId'], optional: ['itemId'] },
  'met-due-date': { ids: ['collectionId', 'itemId'], numbers: ['daysEarly'] },
  'made-friend': { ids: [] },
  commented: { ids: ['collectionId'] },
  'completed-quest': { ids: ['questId'], numbers: ['week'] },
};

/**
 * Check an event from outside and copy across only the fields it is allowed, so
 * nothing personal can be stored by accident. Null if it is malformed.
 */
export function cleanEvent(input: unknown): RewardEvent | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.type !== 'string' || !Object.hasOwn(FIELDS, raw.type)) return null;
  const { ids, optional = [], numbers = [] } = FIELDS[raw.type as RewardEvent['type']];
  const isId = (value: unknown) =>
    typeof value === 'string' && value.length > 0 && value.length <= MAX_ID;
  const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value);

  if (!isNumber(raw.at) || !ids.every((f) => isId(raw[f])) || !numbers.every((f) => isNumber(raw[f]))) {
    return null;
  }
  const event: Record<string, unknown> = { type: raw.type, at: raw.at };
  for (const field of [...ids, ...numbers]) event[field] = raw[field];
  for (const field of optional) if (isId(raw[field])) event[field] = raw[field];
  if (raw.repeat === true && ['ticked', 'unticked', 'completed-list'].includes(raw.type)) {
    event.repeat = true;
  }
  return event as unknown as RewardEvent;
}
