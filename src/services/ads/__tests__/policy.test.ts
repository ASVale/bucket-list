import { isAllowedPlacement, mayPlaceAd, type AdRequest } from '../policy';

const now = new Date('2027-03-01T12:00:00.000Z');
const allowed: AdRequest = {
  switchedOn: true,
  entitlements: { tier: 'free' },
  placement: 'discover-results',
  itemsBefore: 8,
  usingSince: '2027-01-01T00:00:00.000Z',
  now,
};

it('allows an ad when every rule passes', () => {
  expect(mayPlaceAd(allowed)).toBe(true);
  expect(mayPlaceAd({ ...allowed, placement: 'friends-feed-end', itemsBefore: 0 })).toBe(true);
});

const refusals: [string, Partial<AdRequest>][] = [
  ['the switch is off', { switchedOn: false }],
  ['the person is a member', { entitlements: { tier: 'full-set' } }],
  ['the person is on a plan for two', { entitlements: { tier: 'for-two' } }],
  ['there are fewer than eight results', { itemsBefore: 7 }],
  ['it is within the first fortnight', { usingSince: '2027-02-15T12:00:01.000Z' }],
  ['we do not know when they started', { usingSince: null }],
  ['the start date is nonsense', { usingSince: 'last week' }],
  ['the start date is in the future', { usingSince: '2027-04-01T00:00:00.000Z' }],
];

it.each(refusals)('refuses when %s', (_, change) => {
  expect(mayPlaceAd({ ...allowed, ...change })).toBe(false);
});

it('allows one exactly fourteen days in', () => {
  expect(mayPlaceAd({ ...allowed, usingSince: '2027-02-15T12:00:00.000Z' })).toBe(true);
});

it.each([
  'list-form',
  'item-sheet',
  'rating-sheet',
  'tick',
  'map',
  'rewards',
  'reminders',
  'onboarding',
  'settings',
  'shared-list',
  'premium',
  'home',
  'toString',
  '',
])('has no place for ads on "%s"', (placement) => {
  expect(isAllowedPlacement(placement)).toBe(false);
  expect(mayPlaceAd({ ...allowed, placement })).toBe(false);
});
