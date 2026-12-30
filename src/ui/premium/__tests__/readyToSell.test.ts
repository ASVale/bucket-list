import { flags } from '@/config/flags';
import { CAPABILITIES, isFree, PLANS, PRICES_FINAL } from '@/core/entitlements';

import { chargeSteps, LEGAL_PLACEHOLDERS, UPSELL } from '../copy';

it('cannot be switched on for sale before the wording and prices are settled', () => {
  const missing = LEGAL_PLACEHOLDERS.filter((entry) => !entry.text).map((entry) => entry.id);
  const ready = missing.length === 0 && PRICES_FINAL;
  expect(flags.purchases && !ready).toBe(false);
});

it('has a slip for everything that is sold, and for nothing that is free', () => {
  for (const capability of CAPABILITIES) expect(UPSELL[capability] === null).toBe(isFree(capability));
});

it('only mentions a free month on the plan that has one', () => {
  for (const plan of PLANS) {
    const words = chargeSteps(plan.id).map((step) => step.what).join(' ');
    expect(words.includes('£0.00')).toBe(plan.trialMonths > 0);
  }
});
