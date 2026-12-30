import type { ClockTime } from '@/core';

export const DAY_MINUTES = 24 * 60;

export const minutesOf = (time: ClockTime) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export function moved(time: ClockTime, by: number): ClockTime {
  const next = (minutesOf(time) + by + DAY_MINUTES) % DAY_MINUTES;
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${pad(Math.floor(next / 60))}:${pad(next % 60)}`;
}

/** The quiet stretches of one day, midnight to midnight, as fractions of it. */
export function quietParts(from: ClockTime, to: ClockTime): { start: number; end: number }[] {
  const a = minutesOf(from) / DAY_MINUTES;
  const b = minutesOf(to) / DAY_MINUTES;
  if (a === b) return [];
  return a < b ? [{ start: a, end: b }] : [{ start: 0, end: b }, { start: a, end: 1 }];
}
