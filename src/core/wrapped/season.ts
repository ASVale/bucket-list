/**
 * When a Wrapped can be opened.
 *
 * A year's story opens on 1 December as "so far" and can still change. On
 * 1 January it settles and stays as it is. Through December and January the
 * home desk says it is there; for the rest of the year it waits on the Me tab,
 * with the earlier years behind it.
 */
import { dateOfDay, dayIndex, dayOfDate, zoneOffset, type TimeZone } from '../rewards/calendar';

export interface Season {
  /** The newest year whose story can be opened today. */
  year: number;
  /** Whether that year is over, so its story will not change again. */
  settled: boolean;
  /** Whether the home desk says so: all of December and all of January. */
  prompt: boolean;
  /** The year being lived that cannot be opened yet. Absent in December, when it can. */
  waiting?: { year: number; daysLeft: number };
}

/** Where today falls in the Wrapped year, in the person's own time zone. */
export function seasonOf(now: Date, timeZone: TimeZone): Season {
  const today = dayIndex(now.getTime(), zoneOffset(timeZone));
  const { year, month } = dateOfDay(today);
  if (month === 12) return { year, settled: false, prompt: true };
  return {
    year: year - 1,
    settled: true,
    prompt: month === 1,
    waiting: { year, daysLeft: dayOfDate(year, 12, 1) - today },
  };
}

/**
 * The years the person can open, newest first.
 *
 * A year still being lived can be opened in December even with nothing in it:
 * the story then is one card pointing at their lists. A year that is over is
 * only there if something was done in it. Years before the newest one are the
 * year book's, so they need `pastYears`.
 */
export function yearsToOpen(season: Season, withTicks: readonly number[], pastYears: boolean): number[] {
  const years = withTicks.filter((year) => year < season.year && pastYears);
  if (!season.settled || withTicks.includes(season.year)) years.push(season.year);
  return years.sort((a, b) => b - a);
}

/**
 * The year an address may open, or null when there is none to open.
 *
 * Addresses are typed and passed around, so this decides, not the button that
 * led here: four digits naming a year the person can open. Anything else is
 * the newest one.
 */
export function yearAsked(asked: string | readonly string[] | undefined, open: readonly number[]): number | null {
  if (typeof asked === 'string' && /^\d{4}$/.test(asked) && open.includes(Number(asked))) return Number(asked);
  return open[0] ?? null;
}
