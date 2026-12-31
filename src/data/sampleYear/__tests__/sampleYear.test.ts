import { yearPeriod } from '@/core/wrapped';
import { seasonOf } from '@/core/wrapped/season';

import { LISTS } from '../lists';
import { sampleYear } from '..';

/** Different-looking cards, and every one of them the engine's own choice. */
const KINDS = [
  'opening', 'fullest-day', 'finished', 'cuisines', 'screen-time', 'furthest-apart',
  'water-share', 'summits', 'scores', 'type', 'weekday', 'next',
];

describe.each([
  ['2026-12-31', 2026],
  ['2027-03-10', 2026],
  ['2027-11-20', 2026],
  ['2027-12-01', 2027],
  ['2031-12-01', 2031],
])('the sample on %s', (on, year) => {
  const now = new Date(`${on}T12:00:00.000Z`);
  const story = sampleYear(seasonOf(now, 'UTC').year);

  it('is a full story of the newest year that can be opened, the same cards every year', () => {
    expect(story).toMatchObject({ tier: 'full', total: 60, period: { year } });
    expect(story.story.map(({ kind }) => kind)).toEqual(KINDS);
  });

  it('says nothing was done on a day that has not come, or outside its year', () => {
    const { from } = yearPeriod(year, now, 'UTC');
    const best = story.candidates.find(({ stat }) => stat.kind === 'first-last')!.stat;
    if (best.kind !== 'first-last') throw new Error('no first and last');
    expect(best.data.first.at).toBeGreaterThanOrEqual(from * 86_400_000);
    expect(best.data.last.at).toBeLessThan(now.getTime());
    expect(story.total).toBe(LISTS.flatMap(({ rows }) => rows).filter(({ when }) => when && !when.startsWith('-1')).length);
  });
});
