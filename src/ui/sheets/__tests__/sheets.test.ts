import { daysAgo, lastWeekend, shiftDays, whenPhrase, withDay } from '../dateMaths';
import { duration, goesWith, ordinal, questionsLeft, specimenLines } from '../words';

// Monday 28 December 2026, 10:00 local time.
const now = new Date(2026, 11, 28, 10, 0, 0);
const ymd = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

describe('date control sums', () => {
  it('clamps the day to the length of the month', () => {
    expect(ymd(withDay(new Date(2024, 2, 31, 9), { month: 1 }, now))).toEqual([2024, 2, 29]);
    expect(ymd(withDay(new Date(2024, 1, 29, 9), { year: 2023 }, now))).toEqual([2023, 2, 28]);
  });

  it('never goes past now', () => {
    expect(withDay(new Date(2025, 11, 31, 9), { year: 2026 }, now)).toEqual(now);
    expect(shiftDays(now, 1, now)).toEqual(now);
    // Same day but later than now is still the future.
    expect(withDay(new Date(2026, 11, 27, 21), { day: 28 }, now)).toEqual(now);
  });

  it('rolls days over month ends', () => {
    expect(ymd(shiftDays(new Date(2026, 2, 1, 9), -1, now))).toEqual([2026, 2, 28]);
  });

  it('finds the last finished weekend from any day', () => {
    expect(ymd(lastWeekend(now))).toEqual([2026, 12, 26]);
    expect(ymd(lastWeekend(new Date(2026, 11, 27)))).toEqual([2026, 12, 19]);
    expect(ymd(lastWeekend(new Date(2026, 11, 26)))).toEqual([2026, 12, 19]);
    expect(ymd(lastWeekend(new Date(2026, 11, 25)))).toEqual([2026, 12, 19]);
  });

  it('phrases dates relative to now', () => {
    expect(whenPhrase(now, now)).toBe('today, 28 Dec');
    expect(whenPhrase(new Date(2026, 11, 27, 23), now)).toBe('yesterday, 27 Dec');
    expect(whenPhrase(new Date(2024, 2, 9), now)).toBe('on 9 Mar 2024');
    expect(daysAgo(new Date(2026, 11, 1), now)).toBe(27);
  });
});

describe('wording', () => {
  it('says what goes with an item, and nothing when nothing does', () => {
    expect(goesWith({ status: 'todo' })).toBeNull();
    expect(goesWith({ status: 'todo', note: 'x' })).toBe('Its note goes with it. It cannot be undone.');
    expect(goesWith({ status: 'todo', note: 'x', dueOn: '2027-01-01' })).toBe('Its note and due date go with it. It cannot be undone.');
    expect(goesWith({ status: 'done' })).toBe('Its tick goes with it. It cannot be undone.');
    expect(goesWith({ status: 'done', doneAt: '2026-01-01', score: 7 })).toBe('Its tick, date and rating go with it. It cannot be undone.');
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 111].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '102nd',
      '111th',
    ]);
  });

  it('writes durations and question counts', () => {
    expect([45, 120, 155].map(duration)).toEqual(['45 min', '2 h', '2 h 35 min']);
    expect(questionsLeft(3, 0)).toBe('About 3 quick questions');
    expect(questionsLeft(1, 2)).toBe('Last one');
  });

  it('prints only known facts', () => {
    expect(specimenLines({ colour: '#fff', year: 2017, tempC: 0, pickedBy: 'Rachel' })).toEqual([
      ['Year', '2017'],
      ['Temperature', '0 °C'],
      ['Picked by', 'Rachel'],
    ]);
    expect(specimenLines(undefined)).toEqual([]);
  });
});
