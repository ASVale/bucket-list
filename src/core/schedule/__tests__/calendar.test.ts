import {
  addDays,
  dateIn,
  daysBetween,
  dueStatus,
  instantOf,
  isCalendarDate,
  isClockTime,
  monthName,
  timeIn,
  weekdayOf,
  weekStart,
} from '../calendar';

const LONDON = 'Europe/London';

describe('days', () => {
  it('accepts only real days and times', () => {
    expect(['2028-02-29', '2026-12-31'].every(isCalendarDate)).toBe(true);
    expect(['2027-02-29', '2026-13-01', '2026-1-1', '', '2026-12-31T00:00', null].some(isCalendarDate)).toBe(false);
    expect(['00:00', '23:59'].every(isClockTime)).toBe(true);
    expect(['24:00', '9:00', '12:60', undefined].some(isClockTime)).toBe(false);
  });

  it('counts across month, leap and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(daysBetween('2026-12-28', '2027-01-04')).toBe(7);
    expect(daysBetween('2027-01-04', '2026-12-28')).toBe(-7);
  });

  it('counts across both clock changes', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });

  it('knows weekdays, with weeks starting on Monday', () => {
    expect(weekdayOf('2026-12-28')).toBe(1);
    expect(weekdayOf('2027-01-03')).toBe(7);
    expect(weekStart('2027-01-03')).toBe('2026-12-28');
    expect(weekStart('2026-12-28')).toBe('2026-12-28');
    expect(monthName('2027-06-30')).toBe('June');
  });
});

describe('dateIn and timeIn', () => {
  it('uses the day it is where the user is', () => {
    const instant = new Date('2026-12-31T23:30:00Z');
    expect(dateIn(instant, LONDON)).toBe('2026-12-31');
    expect(dateIn(instant, 'Europe/Paris')).toBe('2027-01-01');
    expect(dateIn(instant, 'America/Los_Angeles')).toBe('2026-12-31');
    expect(timeIn(instant, 'Asia/Kolkata')).toBe('05:00');
  });

  it('turns over at local midnight in summer time', () => {
    expect(dateIn(new Date('2026-07-01T22:59:59Z'), LONDON)).toBe('2026-07-01');
    expect(dateIn(new Date('2026-07-01T23:00:00Z'), LONDON)).toBe('2026-07-02');
    expect(timeIn(new Date('2026-07-01T23:00:00Z'), LONDON)).toBe('00:00');
  });

  it("uses the device's own zone when none is given", () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    for (let hour = 0; hour < 24 * 366; hour += 7) {
      const instant = new Date(Date.UTC(2026, 0, 1, hour, 30));
      expect(dateIn(instant)).toBe(dateIn(instant, device));
      expect(timeIn(instant)).toBe(timeIn(instant, device));
    }
  });
});

describe('instantOf', () => {
  it('finds the moment of a wall-clock time in winter and summer', () => {
    expect(instantOf('2026-12-28', '09:00', LONDON).toISOString()).toBe('2026-12-28T09:00:00.000Z');
    expect(instantOf('2026-07-01', '09:00', LONDON).toISOString()).toBe('2026-07-01T08:00:00.000Z');
    expect(instantOf('2027-01-01', '00:00', 'Pacific/Auckland').toISOString()).toBe('2026-12-31T11:00:00.000Z');
  });

  it('moves a skipped time forward and takes the first of a repeated one', () => {
    expect(instantOf('2026-03-29', '01:30', LONDON).toISOString()).toBe('2026-03-29T01:30:00.000Z');
    expect(instantOf('2026-10-25', '01:30', LONDON).toISOString()).toBe('2026-10-25T00:30:00.000Z');
  });

  it('comes back as the same day and time all year, in several zones', () => {
    for (const tz of [undefined, LONDON, 'America/New_York', 'Australia/Lord_Howe']) {
      for (let day = 0; day < 366; day++) {
        const date = addDays('2026-01-01', day);
        const instant = instantOf(date, '09:00', tz);
        expect([dateIn(instant, tz), timeIn(instant, tz)]).toEqual([date, '09:00']);
      }
    }
  });
});

describe('dueStatus', () => {
  const at = (iso: string) => new Date(iso);

  it('keeps an all-day item due until the day is over', () => {
    expect(dueStatus('2026-12-31', at('2026-12-31T00:00:00Z'), LONDON)).toBe('today');
    expect(dueStatus('2026-12-31', at('2026-12-31T23:59:59Z'), LONDON)).toBe('today');
    expect(dueStatus('2026-12-31', at('2027-01-01T00:00:00Z'), LONDON)).toBe('overdue');
  });

  it('judges by the local day, not the UTC one', () => {
    // 00:30 on 2 July in London is still 1 July in UTC.
    expect(dueStatus('2026-07-01', at('2026-07-01T23:30:00Z'), LONDON)).toBe('overdue');
    expect(dueStatus('2026-07-02', at('2026-07-01T23:30:00Z'), LONDON)).toBe('today');
  });

  it('is soon for six days and later after that, clock change or not', () => {
    const now = at('2026-03-27T12:00:00Z');
    expect(dueStatus('2026-03-28', now, LONDON)).toBe('soon');
    expect(dueStatus('2026-04-02', now, LONDON)).toBe('soon');
    expect(dueStatus('2026-04-03', now, LONDON)).toBe('later');
  });

  it('makes a timed item overdue once its time passes', () => {
    const due = { on: '2026-07-01', at: '14:00' };
    expect(dueStatus(due, at('2026-07-01T12:59:00Z'), LONDON)).toBe('today');
    expect(dueStatus(due, at('2026-07-01T13:00:00Z'), LONDON)).toBe('overdue');
  });
});
