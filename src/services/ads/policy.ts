/**
 * Where an advertisement may appear, from the placement policy in
 * `docs/monetisation.md` section 3. Pure, so it can be tested without a screen.
 * Anything not listed here is refused: forms, item and rating sheets, maps,
 * reminders, rewards, onboarding, settings, shared lists, the premium screen.
 */
import { mayShowAds, type Entitlements } from '@/core/entitlements';

const ALLOWED = {
  /** Discover, below at least eight results. */
  'discover-results': { minimumBefore: 8 },
  /** The very end of the friends' activity feed. */
  'friends-feed-end': { minimumBefore: 0 },
} as const;

export type AdPlacement = keyof typeof ALLOWED;

export const AD_PLACEMENTS = Object.keys(ALLOWED) as AdPlacement[];

/** Nobody sees one in their first fortnight. */
export const AD_FREE_DAYS = 14;

const DAY = 24 * 60 * 60 * 1000;

export function isAllowedPlacement(placement: string): placement is AdPlacement {
  return Object.prototype.hasOwnProperty.call(ALLOWED, placement);
}

export interface AdRequest {
  /** `flags.ads`. */
  switchedOn: boolean;
  entitlements: Pick<Entitlements, 'tier'>;
  placement: string;
  /** How many results or feed entries sit above the slot. */
  itemsBefore: number;
  /** ISO 8601: when this person started. Unknown means no ad. */
  usingSince: string | null | undefined;
  now: Date;
}

/** Every rule must pass. When in doubt, the answer is no. */
export function mayPlaceAd(request: AdRequest): boolean {
  const { switchedOn, entitlements, placement, itemsBefore, usingSince, now } = request;
  if (!switchedOn || !mayShowAds(entitlements) || !isAllowedPlacement(placement)) return false;
  if (itemsBefore < ALLOWED[placement].minimumBefore) return false;
  const started = usingSince ? Date.parse(usingSince) : NaN;
  return now.getTime() - started >= AD_FREE_DAYS * DAY;
}
