/**
 * The plans as data. PROPOSED prices from `docs/monetisation.md`: nothing is
 * on sale. When it is, the price shown must come from the App Store, not from
 * this file.
 */
import type { Tier } from './types';

/** Turn true only when the owner has set the real prices. */
export const PRICES_FINAL: boolean = false;

export type PlanId = 'annual' | 'monthly' | 'lifetime' | 'for-two';

export interface Plan {
  id: PlanId;
  tier: Exclude<Tier, 'free'>;
  name: string;
  /** Pounds sterling, in pence, VAT included. */
  pence: number;
  /** How often it renews. Null is paid once and never renews. */
  renews: 'month' | 'year' | null;
  /** Free time before the first charge. */
  trialMonths: 0 | 1;
  /** `later`: the monetisation document adds it after the first paid release. */
  release: 'first' | 'later';
}

export const DEFAULT_PLAN: PlanId = 'annual';

export const PLANS: readonly Plan[] = [
  { id: 'annual', tier: 'full-set', name: 'Annual', pence: 1999, renews: 'year', trialMonths: 1, release: 'first' },
  { id: 'monthly', tier: 'full-set', name: 'Monthly', pence: 299, renews: 'month', trialMonths: 0, release: 'first' },
  { id: 'lifetime', tier: 'full-set', name: 'Lifetime', pence: 5999, renews: null, trialMonths: 0, release: 'first' },
  { id: 'for-two', tier: 'for-two', name: 'For two', pence: 2999, renews: 'year', trialMonths: 0, release: 'later' },
];

export function isPlanId(value: unknown): value is PlanId {
  return PLANS.some((plan) => plan.id === value);
}

export function planById(id: PlanId): Plan {
  return PLANS.find((plan) => plan.id === id) as Plan;
}

/** 1999 → "£19.99" */
export function pounds(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

/** "£19.99 a year", "£59.99 once" */
export function priceLine(plan: Plan): string {
  return `${pounds(plan.pence)} ${plan.renews ? `a ${plan.renews}` : 'once'}`;
}

/** How many whole monthly payments would cost at least as much as this plan. */
export function monthlyPaymentsToMatch(plan: Plan): number {
  return Math.ceil(plan.pence / planById('monthly').pence);
}
