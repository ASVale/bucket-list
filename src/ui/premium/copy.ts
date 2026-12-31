/**
 * Every word that makes a promise about money, in one place, so a lawyer can
 * read one file. Nothing is on sale and the prices are proposals: do not write
 * anything here that says otherwise.
 */
import { flags } from '@/config/flags';
import { planById, pounds, priceLine, type Capability, type PlanId } from '@/core/entitlements';

export const MEMBERSHIP = 'The Full Set';

/**
 * LEGAL PLACEHOLDERS. UK subscription rules change on 1 January 2027 and each
 * of these needs wording checked by a solicitor (`docs/monetisation.md`,
 * sections 1 and 5). `text` stays null until it has been. The screen lists the
 * `subject` of each one that is still missing, and a test refuses to let
 * `flags.purchases` be turned on while any is null.
 */
export const LEGAL_PLACEHOLDERS: { id: string; subject: string; text: string | null }[] = [
  { id: 'automatic-renewal', subject: 'automatic renewal', text: null },
  { id: 'first-charge-date', subject: 'the date of the first charge', text: null },
  { id: 'minimum-total-cost', subject: 'the least you would pay in total', text: null },
  { id: 'how-to-cancel', subject: 'every way to cancel', text: null },
  { id: 'reminder-notices', subject: 'when renewal reminders arrive', text: null },
  { id: 'cooling-off', subject: 'your 14-day right to change your mind', text: null },
];

export const NOT_ON_SALE = {
  title: 'Membership is not on sale yet',
  body: 'Nothing has been charged, and there is nothing here to pay with.',
};

/** What each plan means, said once it is picked. */
export const PLAN_NOTES: Record<PlanId, string> = {
  annual: 'Everything in the set. We plan to make the first month free.',
  monthly: 'Everything in the set, a month at a time. No free month.',
  lifetime: 'Pay once and keep every style we release. It never renews.',
  'for-two': 'Everything in the set for you and one person you name. Planned for after the other plans.',
};

/** For the middle of a sentence: "Choose the annual plan". */
export const PLAN_PHRASES: Record<PlanId, string> = {
  annual: 'the annual plan',
  monthly: 'the monthly plan',
  lifetime: 'lifetime membership',
  'for-two': 'the plan for two',
};

export interface Step {
  when: string;
  what: string;
}

/** What would be charged, and when. Written as "would": none of it exists yet. */
export function chargeSteps(id: PlanId): Step[] {
  const plan = planById(id);
  if (plan.trialMonths > 0) {
    return [
      { when: 'The day you join', what: `${pounds(0)}. You would have everything straight away.` },
      {
        when: 'During that month',
        what: 'Cancel in your App Store subscriptions at least a day before it ends and you would pay nothing.',
      },
      {
        when: 'One month in',
        what: `${pounds(plan.pence)} for the year, then ${priceLine(plan)} until you cancel.`,
      },
    ];
  }
  if (plan.renews === null) {
    return [{ when: 'The day you join', what: `${pounds(plan.pence)}, once. Nothing after that.` }];
  }
  return [
    { when: 'The day you join', what: `${pounds(plan.pence)} for the first ${plan.renews}.` },
    {
      when: `Every ${plan.renews} after`,
      what: `${pounds(plan.pence)}, until you cancel in your App Store subscriptions.`,
    },
  ];
}

/** The four promises, from `docs/monetisation.md` section 1. */
export const ALWAYS_FREE: { title: string; line: string }[] = [
  { title: 'As many lists as you like', line: 'No limit on lists, and none on what goes in them.' },
  { title: 'The style each topic was made for', line: 'Films roll as end credits, pubs are beer mats, books pile up by the bed.' },
  { title: 'Doing it together', line: 'Sharing, groups, joining a friend’s list, comments.' },
  { title: 'Ticking things off', line: 'Every tick, and everything you earn by ticking.' },
];

export const ALSO_FREE =
  'Also free: one extra style for each topic, maps you colour in, your totals, a full summary of your year, and a copy of all your data whenever you want it.';

/** Side by side. `free: null` means the row is only in the set. */
export const COMPARISON: { feature: string; free: string | null; member: string }[] = [
  { feature: 'Lists and items', free: 'No limit', member: 'No limit' },
  { feature: 'Extra styles', free: 'One per topic', member: 'All of them, and new ones first' },
  { feature: 'Form studio', free: 'Try it', member: 'Keep what you make' },
  { feature: 'Year', free: 'Summary to share', member: 'Year book, past years, print file' },
  { feature: 'Statistics', free: 'Totals and progress', member: 'All-time trends, side by side' },
  { feature: 'Maps', free: 'Regions and pins', member: 'More map styles, poster file' },
  ...(flags.dueDates ? [{ feature: 'Reminders', free: 'One per due date', member: 'Several, repeating, any time' }] : []),
  { feature: 'Group size', free: 'Up to 12', member: 'Up to 50' },
  { feature: 'Taking a copy', free: 'All your data', member: 'And a designed PDF' },
  { feature: 'Icons, papers, pens', free: 'A few', member: 'All of them' },
  { feature: 'Badges, titles, avatars', free: 'Earned', member: 'Earned. Never for sale' },
];

/** The slip shown when a free user reaches something in the set. */
export const UPSELL: Record<Capability, { title: string; line: string } | null> = {
  'lists.unlimited': null,
  'styles.own': null,
  'styles.sample': null,
  'studio.preview': null,
  sharing: null,
  'maps.basic': null,
  'stats.totals': null,
  'year.summary': null,
  'reminders.one': null,
  'export.data': null,
  'rewards.earned': null,
  'styles.all': {
    title: 'Another outfit for this list',
    line: 'An extra style changes how the list looks and how you tick it off. Your items, dates and notes stay exactly as they are.',
  },
  'styles.early': {
    title: 'Fresh off the drawing board',
    line: 'New styles, a little before everyone else gets to try them.',
  },
  'studio.save': {
    title: 'Keep the one you made',
    line: 'Playing in the form studio is free. Keeping your colours and wording, and putting them on a list, is not.',
  },
  'groups.large': {
    title: 'Room for a bigger group',
    line: 'A group holds 12 people. With membership it holds 50, and nobody who joins has to pay.',
  },
  'maps.styles': {
    title: 'More ways to draw the map',
    line: 'Other map styles, and a file big enough to print as a poster.',
  },
  'stats.trends': {
    title: 'The long view',
    line: 'Every year side by side, back to your first tick. Your totals and progress are free.',
  },
  'year.book': {
    title: 'Your year, bound',
    line: 'The year book lays everything out as pages, with past years and a file to print. The summary of your year is free.',
  },
  'reminders.custom': {
    title: 'More than one nudge',
    line: 'Several reminders for the same thing, repeating ones, and any time you like. One for each due date is free.',
  },
  'export.pdf': {
    title: 'A printed copy',
    line: 'Your list as a designed PDF. A plain copy of all your data is free.',
  },
  'desk.all': {
    title: 'All the icons and papers',
    line: 'Every app icon, paper and pen. A few are free.',
  },
};
