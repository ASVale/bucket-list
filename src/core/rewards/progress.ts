/** "Three more to go": how far off the next thing is. */
import { AWARDS, awardById, badgeById, BADGES, badgeName, isThankYou } from './catalogue';
import type { Rarity, RewardsState } from './types';

export interface NextStep {
  kind: 'badge' | 'award' | 'level';
  /** Id in the catalogue (the level number, as text, for levels). */
  refId: string;
  /** For badges only: the tier being worked towards. */
  tier?: number;
  name: string;
  how: string;
  rarity: Rarity;
  /** A surprise badge. Do not show it to the user before it is earned. */
  hidden: boolean;
  value: number;
  goal: number;
  /** Always at least 1. */
  remaining: number;
  /** 0 up to, never reaching, 1. */
  fraction: number;
}

function step(
  parts: Omit<NextStep, 'remaining' | 'fraction' | 'value'> & { value: number },
): NextStep {
  // A streak badge can be short of its goal in a new run while the best run
  // reached it, so keep the numbers sensible whatever comes in.
  const value = Math.max(0, Math.min(parts.value, parts.goal - 1));
  return { ...parts, value, remaining: parts.goal - value, fraction: value / parts.goal };
}

/**
 * Progress to a badge's next tier. Null if every tier is earned or there is no
 * such badge.
 */
export function progressToward(state: RewardsState, badgeId: string): NextStep | null {
  const badge = badgeById(badgeId);
  const progress = state.badges.find(({ id }) => id === badgeId);
  const next = progress?.tiers.find(({ earned }) => !earned);
  if (!badge || !progress || !next) return null;
  return step({
    kind: 'badge',
    refId: badge.id,
    tier: next.tier,
    name: badgeName(badge, next.tier),
    how: next.how,
    rarity: next.rarity,
    hidden: badge.hidden,
    value: progress.value,
    goal: next.goal,
  });
}

/**
 * The `count` things the user is closest to, nearest first, for a "nearly
 * there" shelf. Surprises are left out, and so is anything other people do
 * rather than the user. Two things that measure the same
 * (100 ticks, 250 ticks) appear once, as the nearer of the two.
 */
export function nextUp(state: RewardsState, count: number): NextStep[] {
  const byMeasure = new Map<string, NextStep>();
  const offer = (key: string, candidate: NextStep) => {
    const other = byMeasure.get(key);
    if (!other || candidate.goal < other.goal) byMeasure.set(key, candidate);
  };

  for (const badge of BADGES) {
    const next = badge.hidden || isThankYou(badge.measure) ? null : progressToward(state, badge.id);
    if (next) offer(JSON.stringify(badge.measure), next);
  }
  for (const { id, earned, value, goal } of state.awards) {
    const award = earned ? undefined : awardById(id);
    if (!award || isThankYou(award.measure)) continue;
    const { name, how, rarity, measure } = award;
    offer(
      JSON.stringify(measure),
      step({ kind: 'award', refId: id, name, how, rarity, hidden: false, value, goal }),
    );
  }
  const { level } = state;
  if (level.next) {
    offer(
      'level',
      step({
        kind: 'level',
        refId: String(level.next.level),
        name: level.next.name,
        how: `Reach ${level.next.points} points.`,
        rarity: 'common',
        hidden: false,
        value: level.into,
        goal: level.span,
      }),
    );
  }
  return [...byMeasure.values()]
    .sort((a, b) => b.fraction - a.fraction || a.remaining - b.remaining)
    .slice(0, Math.max(0, count));
}

/** "3 more to go", "1 more to go", "40 points to go". */
export function remainingText({ kind, remaining }: NextStep): string {
  if (kind === 'level') return remaining === 1 ? '1 point to go' : `${remaining} points to go`;
  return `${remaining} more to go`;
}

/** How many badges and awards there are, for "12 of 63". Surprises included. */
export const CATALOGUE_SIZE = { badges: BADGES.length, awards: AWARDS.length } as const;
