import {
  dateOfDay,
  dayIndex,
  dayOfDate,
  dayOfPlainDate,
  deviceZone,
  isoWeek,
  minuteOfDay,
  monthOfWeek,
  weekIndex,
  weekOfDay,
  weekStart,
  zoneOffset,
} from '../calendar';

const at = (iso: string) => Date.parse(iso);
const london = zoneOffset('Europe/London');
const auckland = zoneOffset('Pacific/Auckland');
const newYork = zoneOffset('America/New_York');

describe('zoneOffset', () => {
  it('knows summer from winter, to the minute the clocks change', () => {
    expect(london(at('2026-01-15T12:00:00Z'))).toBe(0);
    expect(london(at('2026-07-15T12:00:00Z'))).toBe(60);
    expect(london(at('2026-03-29T00:59:00Z'))).toBe(0);
    expect(london(at('2026-03-29T01:00:00Z'))).toBe(60);
    expect(london(at('2026-10-25T00:59:00Z'))).toBe(60);
    expect(london(at('2026-10-25T01:00:00Z'))).toBe(0);
  });

  it('is not thrown by seconds', () => {
    expect(newYork(at('2026-01-15T12:34:56.789Z'))).toBe(-300);
    // A day on which the clocks change is not remembered as one offset.
    expect(london(at('2026-03-29T00:30:45Z'))).toBe(0);
    expect(london(at('2026-03-29T12:30:45Z'))).toBe(60);
  });

  it('handles half-hour zones and the far side of the date line', () => {
    expect(zoneOffset('Asia/Kolkata')(at('2026-01-01T00:00:00Z'))).toBe(330);
    expect(auckland(at('2026-01-01T00:00:00Z'))).toBe(780);
  });

  it('passes a function through and refuses an unknown name', () => {
    expect(zoneOffset(deviceZone)).toBe(deviceZone);
    expect(() => zoneOffset('Mars/Olympus_Mons')).toThrow(RangeError);
  });
});

it('deviceZone agrees with the Date object', () => {
  const now = at('2026-07-01T12:00:00Z');
  expect(deviceZone(now) + new Date(now).getTimezoneOffset()).toBe(0);
});

describe('days', () => {
  it('uses the local day, not the UTC one', () => {
    const late = at('2026-07-01T23:30:00Z');
    expect(dateOfDay(dayIndex(late, london))).toEqual({ year: 2026, month: 7, day: 2 });
    expect(dateOfDay(dayIndex(late, newYork))).toEqual({ year: 2026, month: 7, day: 1 });
  });

  it('round-trips calendar dates, including before 1970', () => {
    for (const [y, m, d] of [[2024, 2, 29], [1969, 12, 31], [1953, 6, 2], [2026, 12, 31]]) {
      expect(dateOfDay(dayOfDate(y, m, d))).toEqual({ year: y, month: m, day: d });
    }
  });

  it('gives the local minute of the day', () => {
    expect(minuteOfDay(at('2026-07-01T05:15:00Z'), london)).toBe(6 * 60 + 15);
    expect(minuteOfDay(at('2026-07-01T03:00:00Z'), newYork)).toBe(23 * 60);
    expect(minuteOfDay(at('1965-01-01T23:59:00Z'), () => 0)).toBe(1439);
  });

  it('reads plain dates only', () => {
    expect(dayOfPlainDate('1970-01-02')).toBe(1);
    expect(dayOfPlainDate('2026-1-2')).toBeNull();
    expect(dayOfPlainDate('2026-01-02T00:00:00Z')).toBeNull();
  });
});

describe('weeks', () => {
  it('run from Monday to Sunday in local time', () => {
    const sundayNight = weekIndex(at('2026-12-27T23:59:00Z'), london);
    expect(weekIndex(at('2026-12-28T00:00:00Z'), london)).toBe(sundayNight + 1);
    expect(weekIndex(at('2026-12-28T00:00:00Z'), newYork)).toBe(sundayNight);
    expect(dateOfDay(weekStart(sundayNight + 1))).toEqual({ year: 2026, month: 12, day: 28 });
  });

  it('are named as ISO 8601 names them across year ends', () => {
    const name = (y: number, m: number, d: number) => isoWeek(weekOfDay(dayOfDate(y, m, d)));
    expect(name(2026, 12, 28)).toBe('2026-W53');
    expect(name(2027, 1, 3)).toBe('2026-W53');
    expect(name(2027, 1, 4)).toBe('2027-W01');
    expect(name(2024, 12, 30)).toBe('2025-W01');
    expect(name(2021, 1, 1)).toBe('2020-W53');
    expect(name(2026, 1, 1)).toBe('2026-W01');
  });

  it('belong to the month their Thursday is in', () => {
    const month = (y: number, m: number, d: number) => monthOfWeek(weekOfDay(dayOfDate(y, m, d)));
    // Monday 28 Dec 2026 to Sunday 3 Jan 2027: Thursday is 31 December.
    expect(month(2027, 1, 3)).toBe(2026 * 12 + 11);
    expect(month(2027, 1, 4)).toBe(2027 * 12);
  });
});
