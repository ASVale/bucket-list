/** Sliding-window rate limits. */

export interface RateLimit {
  /** How many are allowed… */
  max: number;
  /** …in any period this long. */
  windowMs: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Several windows may apply to one action: all must allow it. */
export const RATE_LIMITS = {
  /** Sign-in codes to one address: a 30 s wait between them, 5 an hour. */
  emailCode: [
    { max: 1, windowMs: 30_000 },
    { max: 5, windowMs: HOUR },
  ],
  /** Sign-in codes from one device, whatever the address. */
  emailCodeDevice: [{ max: 15, windowMs: HOUR }],
  /** Wrong codes for one address, across every code sent to it. */
  wrongCode: [{ max: 15, windowMs: HOUR }],
  friendRequest: [{ max: 20, windowMs: DAY }],
  comment: [
    { max: 5, windowMs: MINUTE },
    { max: 60, windowMs: HOUR },
  ],
  groupInvite: [{ max: 30, windowMs: DAY }],
  /** Lists put in groups, made there, or copied from there. */
  createList: [{ max: 100, windowMs: HOUR }],
  report: [{ max: 20, windowMs: DAY }],
  publish: [{ max: 10, windowMs: DAY }],
  peopleSearch: [{ max: 60, windowMs: MINUTE }],
} as const satisfies Record<string, readonly RateLimit[]>;

export type RateLimitedAction = keyof typeof RATE_LIMITS;

/** How long to wait before one more is allowed; 0 means go ahead. */
export function waitFor(history: readonly number[], limits: readonly RateLimit[], now: number): number {
  let wait = 0;
  for (const { max, windowMs } of limits) {
    // Times in the future mean the clock was put back since: ignore them,
    // or someone could be locked out until the clock catches up.
    const recent = history
      .filter((at) => at > now - windowMs && at <= now)
      .sort((a, b) => a - b);
    if (recent.length >= max) wait = Math.max(wait, recent[recent.length - max]! + windowMs - now);
  }
  return wait;
}

/** History with this use added and anything too old to matter dropped. */
export function recordUse(
  history: readonly number[],
  limits: readonly RateLimit[],
  now: number,
): number[] {
  const longest = Math.max(...limits.map((limit) => limit.windowMs));
  return [...history.filter((at) => at > now - longest && at <= now), now];
}
