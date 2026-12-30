/**
 * Who has the membership ("The Full Set") and what it unlocks. Pure rules: no
 * payment code lives here, or anywhere in the app yet.
 */

/** `for-two` unlocks exactly what `full-set` does, for two people. */
export type Tier = 'free' | 'full-set' | 'for-two';

/**
 * How someone came to have a tier. `preview` is the developer switch;
 * `purchase` and `partner` (the second person on a plan for two) exist so the
 * screens are finished, but nothing in the app can grant them yet.
 */
export type MembershipSource = 'purchase' | 'partner' | 'preview';

export interface Entitlements {
  tier: Tier;
  /** Null when, and only when, the tier is free. */
  source: MembershipSource | null;
  /** ISO 8601 timestamp the tier started. Null when free. */
  since: string | null;
}

export const FREE: Entitlements = { tier: 'free', source: null, since: null };
