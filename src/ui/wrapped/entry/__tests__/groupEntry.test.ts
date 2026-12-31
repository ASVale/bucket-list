import { emptyGroup, richGroup, thinGroup, type GroupCase } from '@/core/wrapped/__fixtures__/groups';
import { ZONE } from '@/core/wrapped/__fixtures__/people';
import { seasonOf } from '@/core/wrapped/season';
import { groupDoneByYear, groupYearsToOpen } from '@/state/groupYears';

import { groupEntryOf } from '../groupEntry';

function on(group: GroupCase, day: string, pastYears = false) {
  const now = new Date(`${day}T12:00:00.000Z`);
  const season = seasonOf(now, ZONE);
  const done = groupDoneByYear(group.input, now, ZONE);
  return groupEntryOf({ season, years: groupYearsToOpen(season, done, pastYears) }, done);
}

it('opens in December as so far', () => {
  expect(on(richGroup, '2026-12-30')).toMatchObject({ state: 'so-far', year: 2026, heading: '2026 so far', opens: true, line: '30 things ticked off. Anything ticked before the year is out goes in too.' });
});

it('has settled in January', () => {
  expect(on(richGroup, '2027-01-15')).toMatchObject({ state: 'settled', year: 2026, heading: '2026, all told', opens: true });
});

it('waits, and opens nothing, while the first year is being lived', () => {
  const entry = groupEntryOf({ season: seasonOf(new Date('2026-11-20T12:00:00Z'), ZONE), years: [] }, { 2026: 1 });
  expect(entry).toMatchObject({ state: 'waiting', opens: false, line: '1 thing ticked off. The story of it opens in 11 days.' });
  expect(entry?.spoken).not.toContain('Open it');
});

it('says nothing when there is nothing to say', () => {
  expect(groupEntryOf({ season: seasonOf(new Date('2026-06-10T12:00:00Z'), ZONE), years: [] }, {})).toBeNull();
});

it('opens December even with nothing ticked, and offers the year before', () => {
  expect(on(emptyGroup, '2026-12-05')).toMatchObject({ opens: true, line: 'Nothing in it yet. Anything ticked before the year is out goes in.', earlier: [{ year: 2025, open: false }] });
  expect(on(emptyGroup, '2026-12-05', true)?.earlier).toEqual([{ year: 2025, open: true }]);
});

it('never names a member', () => {
  for (const group of [thinGroup, richGroup]) {
    const said = JSON.stringify(on(group, '2026-12-30'));
    for (const { person } of group.input.members) expect(said).not.toContain(person.displayName.split(' ')[0]);
  }
});
