import { CAPS, countOf, type Pace, type ReminderSettings, type Visibility, type Wording } from '@/core';
import type { BackendError } from '@/services/backend/types';

/** What finishing in time takes, in a sentence. */
export function paceSentence(pace: Pace, { noun, done }: Wording): string {
  const left = countOf(pace.remaining, noun);
  const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  if (pace.status === 'finished') return `Nothing left: every ${noun} on it is ${done}.`;
  if (pace.status === 'late' || !pace.needed) return `The day has gone, with ${left} left. Give it a new one?`;
  if (pace.daysLeft <= 7) return `${sentence(left)} to go in ${pace.daysLeft === 1 ? 'the one day' : `the ${pace.daysLeft} days`} left.`;
  const { count, every, per } = pace.needed;
  const rate = `${countOf(count, noun)} ${every > 1 ? `every ${every} ${per}s` : `a ${per}`}`;
  const standing =
    pace.status === 'behind'
      ? ` You are ${pace.catchUp} behind that.`
      : pace.status === 'ahead'
        ? ' You are ahead of that.'
        : '';
  return `${sentence(rate)} gets you there.${standing}`;
}

/** What a list of one's own can be, from the fewest people to the most. */
export type OwnVisibility = Exclude<Visibility, 'group'>;
export const SHARING: readonly { visibility: OwnVisibility; title: string; short: string; who: string }[] = [
  { visibility: 'private', title: 'Private', short: 'Nobody but you, your groups included.', who: 'Nobody sees anything on it, your groups included.' },
  {
    visibility: 'groups',
    title: 'My groups',
    short: 'Only a group of yours that has the same list.',
    who: 'If a group of yours has the same list, people in it see what you have done and when, with your ratings and notes.',
  },
  {
    visibility: 'friends',
    title: 'Friends',
    short: 'Your friends, and your groups with the same list.',
    who: 'Friends see what is on it, what you have ticked and when, and how you rated it. Your groups see your notes too.',
  },
  {
    visibility: 'public',
    title: 'Everyone',
    short: 'Anybody using the app.',
    who: 'Anybody using the app sees what is on it, what you have ticked and when, and how you rated it. Your groups see your notes too.',
  },
];

export const sharingName = (visibility: OwnVisibility): string => SHARING.find((one) => one.visibility === visibility)!.title;

/** What reminders this list will bring, given the choices made for the whole app. */
export function reminderSentence(settings: ReminderSettings, muted: boolean): string {
  if (!settings.enabled) return 'Reminders are switched off for the whole app, so this list stays quiet too.';
  if (muted) return 'This list keeps quiet, whatever is due on it.';
  const when = [
    settings.eveningBefore ? 'the evening before' : null,
    settings.morningOf ? 'on the morning' : null,
    settings.overdue ? 'once if you miss it' : null,
  ].filter(Boolean);
  const due =
    when.length === 0 ? null : `When something is due: ${when.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
  const pace = settings.paceCheckIns ? 'At most once a week if you fall behind your finish date.' : null;
  return [due, pace].filter(Boolean).join(' ') || 'Every kind of reminder is switched off at the moment.';
}

/** What is wrong with a list that other people are to see. */
function cannotBeShown({ items, title, wording }: Extract<BackendError, { kind: 'invalid' }>['fields']): string {
  const reason = items ?? title ?? wording;
  const where = items ? 'Something on it' : title ? 'Its name' : 'One of its own words';
  switch (reason) {
    case 'too-long':
      return `There is too much on it to share. ${CAPS.items_on_a_list.toLocaleString('en-GB')} things is the most, with a page or two about each.`;
    case 'too-many-links':
      return `${where} has a web address in it, and everybody would see it. Take that out first, or show it only to friends.`;
    case 'bad-characters':
      return `${where} has hidden characters in it that turn writing back to front. Type it out afresh first.`;
    case undefined:
      return 'That did not work, so nothing was changed. Try again.';
    default:
      return `${where} can’t be shown to everybody as it is. Have another look at it first.`;
  }
}

/** Why sharing could not be changed. */
export function sharingProblem(error: BackendError): string {
  switch (error.kind) {
    case 'not-signed-in':
      return 'Sharing needs an account, so that people know whose list it is.';
    case 'offline':
      return 'You are offline. Nothing was changed; try again when you are back.';
    case 'rate-limited':
      return 'That is a lot of changes at once. Give it a minute, then try again.';
    case 'not-found':
      return 'That group is no longer there.';
    case 'not-allowed':
      if (error.reason === 'finish-sign-up') return 'Finish making your account first: it only needs a username.';
      if (error.reason === 'nothing-in-common') return 'The two lists have nothing on them in common, so they can’t be linked.';
      if (error.reason === 'not-yours-to-take-out') return 'Only whoever put it there, or whoever runs the group, can take it out.';
      return error.reason === 'too-many-lists'
        ? 'You have put as many lists into groups as one person can. Take one out first.'
        : 'You cannot share it there.';
    case 'invalid':
      return cannotBeShown(error.fields);
    default:
      return 'That did not work, so nothing was changed. Try again.';
  }
}
