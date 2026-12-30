import {
  avatarById,
  AVATARS,
  awardById,
  AWARDS,
  badgeById,
  badgeName,
  BADGES,
  DEFAULT_AVATAR,
  DEFAULT_TITLE,
  howTo,
  isThankYou,
  ruleText,
  titleById,
  TITLES,
} from '../catalogue';
import { LEVELS } from '../levels';
import type { UnlockRule } from '../types';

const unique = (values: string[]) => expect(new Set(values).size).toBe(values.length);

function expectReachable(rule: UnlockRule) {
  if (rule.by === 'level') expect(LEVELS[rule.level - 1]).toBeDefined();
  if (rule.by === 'badge') expect(badgeById(rule.badgeId)?.tiers[rule.tier - 1]).toBeDefined();
  if (rule.by === 'award') expect(awardById(rule.awardId)).toBeDefined();
}

it('is as large as it was meant to be', () => {
  expect(BADGES.length).toBeGreaterThanOrEqual(40);
  expect(AWARDS.length).toBeGreaterThanOrEqual(10);
  expect(TITLES.length).toBeGreaterThanOrEqual(25);
  expect(AVATARS.length).toBeGreaterThanOrEqual(30);
  expect(AVATARS.filter(({ rule }) => rule.by === 'free')).toHaveLength(8);
});

it('has no two things with one id or one name', () => {
  for (const list of [BADGES, AWARDS, TITLES, AVATARS]) {
    unique(list.map(({ id }) => id));
    unique(list.map(({ name }) => name));
    list.forEach(({ id }) => expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/));
  }
});

it('gives every badge rising tiers, finished sentences and art direction', () => {
  for (const badge of BADGES) {
    expect(badge.tiers.length).toBeGreaterThan(0);
    badge.tiers.forEach((tier, i) => {
      if (i > 0) expect(tier.goal).toBeGreaterThan(badge.tiers[i - 1].goal);
      expect(howTo(badge, i + 1)).toMatch(/^[A-Z][^{}]*\.$/);
      // "Do 1 things" would be a missing singular.
      expect(howTo(badge, i + 1)).not.toMatch(/\b1 \w+s\b/);
    });
    expect(badge.art.length).toBeGreaterThan(20);
  }
});

it('says no numbers about other people taking your lists', () => {
  const badges = BADGES.filter(({ measure }) => isThankYou(measure));
  const awards = AWARDS.filter(({ measure }) => isThankYou(measure));
  expect([...badges, ...awards].map(({ id }) => id)).toEqual(['passed-around', 'standard-reference']);
  const words = [
    ...badges.flatMap((badge) => [badge.how, ...badge.tiers.map((_, i) => howTo(badge, i + 1))]),
    ...awards.flatMap(({ how, citation }) => [how, citation]),
  ];
  for (const text of words) expect(text).not.toMatch(/\d|\{n\}|times/);
});

it('unlocks titles and avatars only by things that exist', () => {
  [...TITLES, ...AVATARS].forEach(({ rule }) => expectReachable(rule));
});

it('starts everyone with a free title and avatar', () => {
  expect(titleById(DEFAULT_TITLE)?.rule).toEqual({ by: 'free' });
  expect(avatarById(DEFAULT_AVATAR)?.rule).toEqual({ by: 'free' });
});

it('looks things up by id', () => {
  expect(badgeById('wet-ink')?.name).toBe('Wet Ink');
  expect(awardById('nope')).toBeUndefined();
});

it('names tiers only when there are several', () => {
  expect(badgeName(badgeById('well-stamped')!, 2)).toBe('Well Stamped II');
  expect(badgeName(badgeById('wet-ink')!, 1)).toBe('Wet Ink');
  expect(howTo(badgeById('passport-control')!, 4)).toBe('Visit 100 countries.');
});

it('explains every lock without giving a surprise away', () => {
  [...TITLES, ...AVATARS].forEach(({ rule }) => expect(ruleText(rule)).toMatch(/\.$/));
  expect(ruleText({ by: 'badge', badgeId: 'midnight-oil', tier: 1 })).toBe('Comes with a surprise.');
  expect(ruleText({ by: 'level', level: 4 })).toBe('Reach level 4.');
});
