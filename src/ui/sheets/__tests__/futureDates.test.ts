import {
  addMonths,
  dayFrom,
  dueMark,
  dueSentence,
  howFar,
  monthWeeks,
  quickDays,
  quickTargets,
  shortDay,
} from '../futureDates';

// Monday 28 December 2026, 10:00 local time.
const now = new Date(2026, 11, 28, 10);
const today = '2026-12-28';
const days = (list: { label: string; on: string }[]) => list.map(({ label, on }) => `${label} ${on}`);

describe('quick answers', () => {
  it('offers the usual days', () => {
    expect(days(quickDays(today))).toEqual([
      'Today 2026-12-28',
      'Tomorrow 2026-12-29',
      'This weekend 2027-01-02',
      'Next week 2027-01-04',
      'In a month 2027-01-28',
    ]);
  });

  it('means the next weekend once this one has started', () => {
    expect(days(quickDays('2027-01-02'))).toContain('Next weekend 2027-01-09');
    expect(days(quickDays('2027-01-03'))).toContain('Next weekend 2027-01-09');
  });

  it('never gives one day two names', () => {
    expect(quickDays('2027-01-03').map(({ label }) => label)).not.toContain('Next week');
    expect(quickDays('2027-01-01').map(({ label }) => label)).not.toContain('This weekend');
  });

  it('looks past a year end that is nearly here', () => {
    expect(days(quickTargets(today))).toContain('End of 2027 2027-12-31');
    expect(days(quickTargets('2026-05-01'))).toContain('End of the year 2026-12-31');
  });
});

describe('months', () => {
  it('cuts the day to the length of the month and rolls over years', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-28', 1)).toBe('2027-01-28');
    expect(dayFrom(2027, -1, 5)).toBe('2026-12-05');
  });

  it('lays a month out from Monday', () => {
    const weeks = monthWeeks(2027, 1);
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe('2027-02-01');
    const january = monthWeeks(2027, 0);
    expect(january[0]).toEqual([null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
    expect(january.every((week) => week.length === 7)).toBe(true);
  });
});

describe('words', () => {
  it.each([
    [{ on: '2026-12-25' }, 'Overdue by 3 days'],
    [{ on: '2026-12-27' }, 'Overdue by 1 day'],
    [{ on: '2026-12-28', at: '09:00' }, 'Overdue since 9 am today'],
    [{ on: '2026-12-28' }, 'Due today'],
    [{ on: '2026-12-28', at: '14:30' }, 'Due today at 2.30 pm'],
    [{ on: '2026-12-29' }, 'Due tomorrow'],
    [{ on: '2027-02-13' }, 'Due Saturday 13 Feb 2027'],
    [{ on: '2026-12-31', at: '18:00' }, 'Due Thursday 31 Dec at 6 pm'],
  ])('says %j as "%s"', (due, words) => {
    expect(dueSentence(due, now)).toBe(words);
  });

  it('says how far off a day is', () => {
    const far = ['2026-12-28', '2026-12-29', '2027-02-08', '2027-06-30', '2029-12-31', '2026-12-26'];
    expect(far.map((date) => howFar(date, today))).toEqual([
      'today', 'tomorrow', 'in 6 weeks', 'in 6 months', 'in 3 years', '2 days ago',
    ]);
    expect(shortDay('2026-12-31', today)).toBe('31 Dec');
  });

  it('fits a date in the margin', () => {
    const mark = (dueOn: string, due: 'overdue' | 'today' | 'soon' | 'later') =>
      dueMark({ dueOn, due }, today)?.text;
    expect(mark('2026-12-25', 'overdue')).toBe('3d late');
    expect(mark('2026-12-28', 'overdue')).toBe('late');
    expect(mark('2024-12-25', 'overdue')).toBe('late');
    expect(mark('2026-12-28', 'today')).toBe('today');
    expect(mark('2027-01-02', 'soon')).toBe('Sat 2');
    expect(mark('2027-02-14', 'later')).toBe('14 Feb');
    expect(mark('2028-02-14', 'later')).toBe('Feb 28');
    expect(dueMark({}, today)).toBeNull();
  });
});
