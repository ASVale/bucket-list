import {
  can,
  canChooseStyle,
  CAPABILITIES,
  DEFAULT_PLAN,
  FREE,
  groupSizeLimit,
  isFree,
  isMember,
  isPlanId,
  listWearsStyle,
  mayShowAds,
  monthlyPaymentsToMatch,
  planById,
  PLANS,
  pounds,
  priceLine,
  restoreEntitlements,
  type Capability,
} from '..';

const free = { tier: 'free' } as const;
const member = { tier: 'full-set' } as const;
const two = { tier: 'for-two' } as const;

describe('can', () => {
  const alwaysFree: Capability[] = [
    'lists.unlimited',
    'styles.own',
    'styles.sample',
    'studio.preview',
    'sharing',
    'maps.basic',
    'stats.totals',
    'year.summary',
    'reminders.one',
    'export.data',
    'rewards.earned',
  ];

  it.each(alwaysFree)('%s is free for everyone', (capability) => {
    expect(can(free, capability)).toBe(true);
    expect(isFree(capability)).toBe(true);
  });

  it.each(CAPABILITIES.filter((c) => !alwaysFree.includes(c)))('%s needs membership', (capability) => {
    expect(can(free, capability)).toBe(false);
    expect(isFree(capability)).toBe(false);
  });

  it.each(CAPABILITIES)('members have %s, on either plan', (capability) => {
    expect(can(member, capability)).toBe(true);
    expect(can(two, capability)).toBe(true);
  });

  it('sells nothing that is earned', () => {
    expect(CAPABILITIES.filter((c) => c.startsWith('rewards')).every(isFree)).toBe(true);
  });

  it('gives bigger groups to members', () => {
    expect(groupSizeLimit(free)).toBe(12);
    expect(groupSizeLimit(member)).toBe(50);
  });
});

describe('styles', () => {
  it('lets a free person choose the topic form and the sample only', () => {
    expect(canChooseStyle(free, 'own')).toBe(true);
    expect(canChooseStyle(free, 'sample')).toBe(true);
    expect(canChooseStyle(free, 'extra')).toBe(false);
    expect(canChooseStyle(two, 'extra')).toBe(true);
  });

  it('shows a paid style to everyone when one person on the list is a member', () => {
    expect(listWearsStyle([free, free, member], 'extra')).toBe(true);
    expect(listWearsStyle([free, free], 'extra')).toBe(false);
    expect(listWearsStyle([free], 'own')).toBe(true);
    expect(listWearsStyle([], 'extra')).toBe(false);
  });
});

it('never shows ads to members', () => {
  expect(mayShowAds(free)).toBe(true);
  expect(mayShowAds(member)).toBe(false);
  expect(mayShowAds(two)).toBe(false);
  expect(isMember(FREE)).toBe(false);
});

describe('plans', () => {
  it('defaults to annual, the only plan with a trial', () => {
    expect(DEFAULT_PLAN).toBe('annual');
    expect(PLANS.filter((plan) => plan.trialMonths > 0).map((plan) => plan.id)).toEqual(['annual']);
  });

  it('writes prices the way they are charged', () => {
    expect(PLANS.map(priceLine)).toEqual(['£19.99 a year', '£2.99 a month', '£59.99 once', '£29.99 a year']);
    expect(pounds(0)).toBe('£0.00');
  });

  it('compares annual with monthly', () => {
    expect(monthlyPaymentsToMatch(planById('annual'))).toBe(7);
  });

  it('recognises plan ids', () => {
    expect(isPlanId('lifetime')).toBe(true);
    expect(isPlanId('weekly')).toBe(false);
    expect(isPlanId(undefined)).toBe(false);
  });
});

describe('restoreEntitlements', () => {
  const since = '2026-12-28T09:00:00.000Z';

  it('keeps a developer preview in a development build with nothing on sale', () => {
    const saved = { tier: 'full-set', source: 'preview', since };
    expect(restoreEntitlements(saved, false, true)).toEqual(saved);
  });

  it('refuses a preview once purchases are on, or in a release build', () => {
    const saved = { tier: 'for-two', source: 'preview', since };
    expect(restoreEntitlements(saved, true, true)).toEqual(FREE);
    expect(restoreEntitlements(saved, false, false)).toEqual(FREE);
    expect(restoreEntitlements(saved, true, false)).toEqual(FREE);
  });

  it('does not believe a purchase while purchases are off', () => {
    const saved = { tier: 'full-set', source: 'purchase', since };
    expect(restoreEntitlements(saved, false)).toEqual(FREE);
    expect(restoreEntitlements(saved, true)).toEqual(saved);
  });

  it.each([
    null,
    undefined,
    'full-set',
    {},
    { tier: 'free', source: null, since: null },
    { tier: 'gold', source: 'preview', since },
    { tier: 'full-set', source: 'gift', since },
    { tier: 'full-set', source: 'preview', since: 'yesterday-ish' },
    { tier: 'full-set', source: 'preview' },
  ])('treats %j as free', (saved) => {
    expect(restoreEntitlements(saved, true)).toEqual(FREE);
  });
});
