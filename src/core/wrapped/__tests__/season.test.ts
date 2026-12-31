import { seasonOf, yearAsked, yearsToOpen } from '../season';

const ZONE = 'Europe/London';
const at = (iso: string) => new Date(iso);

describe('seasonOf', () => {
  it('opens the year on 1 December, still unsettled, and says so on the home desk', () => {
    expect(seasonOf(at('2026-12-01T00:30:00Z'), ZONE)).toEqual({ year: 2026, settled: false, prompt: true });
    expect(seasonOf(at('2026-12-31T23:30:00Z'), ZONE)).toEqual({ year: 2026, settled: false, prompt: true });
  });

  it('keeps the year shut on the last day of November', () => {
    expect(seasonOf(at('2026-11-30T23:30:00Z'), ZONE)).toEqual({
      year: 2025, settled: true, prompt: false, waiting: { year: 2026, daysLeft: 1 },
    });
  });

  it('settles the year on 1 January and keeps saying so all month', () => {
    expect(seasonOf(at('2027-01-01T00:30:00Z'), ZONE)).toMatchObject({ year: 2026, settled: true, prompt: true });
    expect(seasonOf(at('2027-01-31T12:00:00Z'), ZONE)).toMatchObject({ year: 2026, settled: true, prompt: true });
  });

  it('goes quiet from February, with the new year waiting for December', () => {
    expect(seasonOf(at('2027-02-01T12:00:00Z'), ZONE)).toEqual({
      year: 2026, settled: true, prompt: false, waiting: { year: 2027, daysLeft: 303 },
    });
  });

  it('goes by the day where the person is, not the day in Greenwich', () => {
    // Half past eleven at night on 30 November in London is already 1 December in Auckland.
    const moment = at('2026-11-30T23:30:00Z');
    expect(seasonOf(moment, 'Pacific/Auckland').year).toBe(2026);
    expect(seasonOf(moment, ZONE).year).toBe(2025);
    // And New Year's morning in London is still the old year in Los Angeles.
    expect(seasonOf(at('2027-01-01T06:00:00Z'), 'America/Los_Angeles')).toMatchObject({ year: 2026, settled: false });
  });
});

describe('yearsToOpen', () => {
  const december = seasonOf(at('2026-12-30T12:00:00Z'), ZONE);
  const march = seasonOf(at('2027-03-10T12:00:00Z'), ZONE);

  it('offers the year being lived in December even with nothing in it', () => {
    expect(yearsToOpen(december, [], false)).toEqual([2026]);
  });

  it('offers a year that is over only if something was done in it', () => {
    expect(yearsToOpen(march, [], true)).toEqual([]);
    expect(yearsToOpen(march, [2027], true)).toEqual([]);
    expect(yearsToOpen(march, [2027, 2026], false)).toEqual([2026]);
  });

  it('keeps earlier years for those whose membership has them', () => {
    expect(yearsToOpen(december, [2026, 2025, 2023], false)).toEqual([2026]);
    expect(yearsToOpen(december, [2026, 2025, 2023], true)).toEqual([2026, 2025, 2023]);
  });

  it('never offers a year that has not opened yet', () => {
    expect(yearsToOpen(march, [2027, 2026, 2025], true)).toEqual([2026, 2025]);
  });
});

describe('yearAsked', () => {
  it('opens the year in the address when it is one the person can open', () => {
    expect(yearAsked('2025', [2026, 2025])).toBe(2025);
  });

  it('falls back to the newest for anything else', () => {
    expect(yearAsked('2024', [2026, 2025])).toBe(2026);
    expect(yearAsked('20x6', [2026, 2025])).toBe(2026);
    expect(yearAsked(['2025'], [2026, 2025])).toBe(2026);
    expect(yearAsked(undefined, [2026, 2025])).toBe(2026);
  });

  it('is null when there is nothing to open', () => {
    expect(yearAsked('2026', [])).toBeNull();
  });
});
