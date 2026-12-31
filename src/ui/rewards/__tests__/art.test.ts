import { AWARDS, BADGES, LEVELS } from '@/core/rewards';

import { AWARD_ART } from '../art/awards';
import { LEVEL_ART } from '../art/levels';
import { MOTIFS } from '../art/motifs';
import { SUBJECT_MOTIFS } from '../art/subjects';
import { FAMILIES } from '../words';

// Every badge there is, those that wait for due dates included.
jest.mock('@/config/flags', () => ({
  flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true },
}));

it('has a drawing for everything in the catalogue', () => {
  const badges = { ...MOTIFS, ...SUBJECT_MOTIFS };
  expect(BADGES.filter(({ id }) => !badges[id]).map(({ id }) => id)).toEqual([]);
  expect(AWARDS.filter(({ id }) => !AWARD_ART[id]).map(({ id }) => id)).toEqual([]);
  expect(LEVEL_ART).toHaveLength(LEVELS.length);
});

it('has a heading for every family', () => {
  const families = new Set(BADGES.map(({ family }) => family));
  expect(new Set(FAMILIES.map(({ id }) => id))).toEqual(families);
});
