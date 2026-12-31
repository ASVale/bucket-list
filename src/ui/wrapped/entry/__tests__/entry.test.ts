import { wrapped, yearPeriod, yearsWithTicks } from '@/core/wrapped';
import { NOW, PEOPLE, ZONE, emptyYear, oneTick, richYear, type Person } from '@/core/wrapped/__fixtures__/people';
import { seasonOf, yearsToOpen } from '@/core/wrapped/season';

import { doneByYear, entryOf, oldYearAddress, storyAddress } from '../entry';

const at = (day: string) => new Date(`${day}T12:00:00.000Z`);

/** What the cards say for a made-up person on a day, as the hooks work it out for a real one. */
function entryFor({ input: { collections, trackers } }: Person, day: string, member = false) {
  const now = at(day);
  const season = seasonOf(now, ZONE);
  const years = yearsToOpen(season, yearsWithTicks(collections, trackers, ZONE), member);
  return entryOf({ season, years }, doneByYear(collections, trackers, now, ZONE));
}

describe('doneByYear', () => {
  it.each(PEOPLE.map((person) => [person.id, person] as const))('counts each year as that year’s story does (%s)', (_id, { input }) => {
    const done = doneByYear(input.collections, input.trackers, NOW, ZONE);
    for (const year of [2023, 2024, 2025, 2026]) {
      expect([year, done[year] ?? 0]).toEqual([year, wrapped({ ...input, period: yearPeriod(year, NOW, ZONE) }).total]);
    }
  });

  it('leaves out what a made-up person has not done yet on the day they are looked at', () => {
    const { collections, trackers } = richYear.input;
    const june = doneByYear(collections, trackers, at('2026-06-10'), ZONE);
    const december = doneByYear(collections, trackers, NOW, ZONE);
    expect(june[2026]).toBeGreaterThan(0);
    expect(june[2026]).toBeLessThan(december[2026]!);
    expect(june[2025]).toBe(december[2025]);
  });
});

describe('entryOf', () => {
  it('opens the year in December as so far, and says so on the desk', () => {
    const entry = entryFor(richYear, '2026-12-30');
    expect(entry).toMatchObject({ state: 'so-far', year: 2026, heading: '2026 so far', action: 'Open it', href: '/wrapped', desk: true, book: 2026 });
    expect(entry.line).toBe(`${entry.done} things done. Anything you tick before the year is out goes in too.`);
    expect(entry.deskLine).toBe(`${entry.done} things, and counting.`);
    expect(entry.ahead).toBeUndefined();
    expect(entry.putAway).toBe('Put this away until next December. It stays on the Me tab.');
    expect(entry.spoken).toBe(`The lap of honour. 2026 so far. ${entry.line} Open it`);
  });

  it('settles it in January, still on the desk', () => {
    const entry = entryFor(richYear, '2027-01-15');
    expect(entry).toMatchObject({ state: 'settled', year: 2026, heading: 'Your 2026', href: '/wrapped', desk: true });
    expect(entry.line).toBe(`${entry.done} things done. The year is over, so this is how it stays.`);
    expect(entry.deskLine).toBe(`${entry.done} things, all settled.`);
    expect(entry.ahead).toBeUndefined();
    expect(entry.putAway).toBe('Put this away until December. It stays on the Me tab.');
  });

  it('keeps last year from February to November, off the desk, with a quiet line for the year being lived', () => {
    const entry = entryFor(richYear, '2026-06-10');
    expect(entry).toMatchObject({ state: 'kept', year: 2025, heading: 'Your 2025', href: '/wrapped', desk: false, book: 2025 });
    expect(entry.line).toMatch(/^\d+ things done\. It hangs here whenever you want it again\.$/);
    expect(entry.ahead).toMatch(/^2026 opens on 1 December\. \d+ things in it so far\.$/);
    expect(entryFor(richYear, '2027-03-10').ahead).toBe('2027 opens on 1 December. Nothing in it yet.');
  });

  it('counts the days only in the last month', () => {
    expect(entryFor(richYear, '2026-10-31').ahead).toMatch(/^2026 opens on 1 December\./);
    expect(entryFor(richYear, '2026-11-20').ahead).toMatch(/^2026 opens in 11 days\./);
    expect(entryFor(richYear, '2026-11-30').ahead).toMatch(/^2026 opens tomorrow\./);
  });

  it('has a kind line and nothing to press when no year can be opened', () => {
    const nothing = entryFor(emptyYear, '2026-03-10');
    expect(nothing).toMatchObject({ state: 'waiting', year: 2026, done: 0, heading: 'The lap of honour', desk: false, earlier: [] });
    expect(nothing.line).toBe('Your look back at 2026 opens on 1 December. Nothing in it yet. The first thing you tick starts it.');
    expect(nothing.href).toBeUndefined();
    expect(nothing.action).toBeUndefined();
    expect(nothing.book).toBeUndefined();

    const started = entryFor(oneTick, '2026-09-01');
    expect(started).toMatchObject({ state: 'waiting', done: 1, book: 2026 });
    expect(started.line).toBe('Your look back at 2026 opens on 1 December. 1 thing in it so far.');
    expect(started.href).toBeUndefined();
  });

  it('opens an empty year in December without putting it on the desk', () => {
    const entry = entryFor(emptyYear, '2026-12-30');
    expect(entry).toMatchObject({ state: 'so-far', done: 0, href: '/wrapped', desk: false });
    expect(entry.line).toBe('Nothing in it yet. Anything you tick before the year is out goes in.');
    expect(entry.book).toBeUndefined();
  });

  it('says nothing on the desk in January when last year had nothing in it', () => {
    expect(entryFor(emptyYear, '2027-01-15')).toMatchObject({ state: 'waiting', year: 2027, desk: false });
  });

  it('shows the earlier years to everyone, open only to those whose membership has them', () => {
    expect(entryFor(richYear, '2026-12-30').earlier).toEqual([{ year: 2025, open: false }, { year: 2024, open: false }]);
    expect(entryFor(richYear, '2026-12-30', true).earlier).toEqual([{ year: 2025, open: true }, { year: 2024, open: true }]);
    // Neither the year the card is about nor the one being lived is an earlier year.
    expect(entryFor(richYear, '2026-06-10', true).earlier).toEqual([{ year: 2024, open: true }]);
  });
});

describe('addresses', () => {
  it('names a year only when it is not the newest', () => {
    expect(storyAddress()).toBe('/wrapped');
    expect(storyAddress(2025)).toBe('/wrapped?year=2025');
  });

  it('sends an old year address to the same year’s story, and anything else to the newest', () => {
    expect(oldYearAddress('2024')).toBe('/wrapped?year=2024');
    expect(oldYearAddress(undefined)).toBe('/wrapped');
    expect(oldYearAddress('last')).toBe('/wrapped');
    expect(oldYearAddress(['2024', '2025'])).toBe('/wrapped');
    expect(oldYearAddress('2024&x=<script>')).toBe('/wrapped');
  });
});

describe('the sample', () => {
  it('is offered where there is no story of their own to open, whatever the month', () => {
    // December, with an empty year to open; and March and November, with none.
    for (const [day, year] of [['2026-12-31', 2026], ['2027-03-10', 2026], ['2027-11-20', 2026]] as const) {
      expect(entryFor(emptyYear, day).sample).toMatchObject({ year, action: 'Play the sample', href: '/me/sample' });
    }
  });

  it('is still there for somebody whose year cannot be opened yet, and says how that stands', () => {
    const season = seasonOf(at('2027-03-10'), ZONE);
    expect(entryOf({ season, years: [] }, { 2027: 40 }).sample?.own).toBe('Your look back at 2027 opens on 1 December. 40 things in it so far.');
  });

  it('is gone from the first thing of their own that can be opened, and back if that is unticked', () => {
    const season = seasonOf(at('2026-12-30'), ZONE);
    const offered = (things: number) => entryOf({ season, years: [2026] }, { 2026: things }).sample !== undefined;
    expect([0, 1, 6, 0].map(offered)).toEqual([true, false, false, true]);
    expect(entryFor(oneTick, '2026-12-30')).not.toHaveProperty('sample');
    expect(entryFor(richYear, '2027-03-10')).not.toHaveProperty('sample');
  });
});
