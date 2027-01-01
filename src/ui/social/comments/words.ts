/** What the comments say that depends on data. Pure, and tested. */
import { flags } from '@/config/flags';
import { LIMITS } from '@/core';
import type { BackendError, ListSharing } from '@/services/backend/types';

import type { ReportWords } from '../ReportSlip';
import { ago, count, problemOf } from '../words';

/** "just now", "5 minutes ago", "3 hours ago", then by the day. */
export function since(iso: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${count(minutes, 'minute')} ago`;
  if (minutes < 12 * 60) return `${count(Math.floor(minutes / 60), 'hour')} ago`;
  return ago(iso, now);
}

/** Long enough to fold away behind "Read the rest". */
export const isLong = (body: string) => body.length > 260 || body.split('\n').length > 6;

/** "120 of 500", or how far over it is. */
export function counter(length: number): { text: string; over: boolean } {
  const over = length - LIMITS.comment;
  return over > 0 ? { text: `${over} too many`, over: true } : { text: `${length} of ${LIMITS.comment}`, over: false };
}

/** Why a comment did not go in. */
export function whyNot(error: BackendError): string {
  if (error.kind === 'offline') return 'There’s no connection, so it hasn’t been sent.';
  if (error.kind === 'not-found') return 'What this was about has been taken away.';
  if (error.kind === 'not-allowed' && error.reason === 'not-shared') {
    return 'This list isn’t shared any more, so nobody could read it.';
  }
  if (error.kind === 'invalid') {
    switch (error.fields.body) {
      case 'empty': return 'There’s nothing written yet.';
      case 'too-long': return `That is too long: ${LIMITS.comment} characters is the most.`;
      case 'too-many-links': return 'One web address in a comment is the most.';
      case 'blocked-term': return 'There’s a word in it that can’t be used here.';
      default: return 'Something in it isn’t right. Have another look.';
    }
  }
  return problemOf(error).text;
}

/** Who can read what is written under an item. */
export function readers(visibility: ListSharing['visibility'], group?: string): string {
  switch (visibility) {
    case 'group': return group ? `Everyone in “${group}” can read these.` : 'Everyone in the group can read these.';
    case 'friends': return 'Your friends can read these.';
    case 'public': return 'Anyone who can see this list can read these.';
    // Nobody can open it, so there is nowhere to write.
    case 'groups':
    case 'private': return '';
  }
}

export const NAME_SHOWN = 'Your name, username and picture are shown beside it, even if your profile is private.';

/*
 * FOR REVIEW BEFORE LAUNCH, like `reportWords`: these are promises about
 * moderation, and with a real service somebody has to be reading.
 */
export function reportThing(thing: 'comment' | 'list'): ReportWords {
  return {
    question: `Report this ${thing}?`,
    what: flags.demoBackend
      ? 'This will go to the people who look after Bucket List, but this is a preview: for now the report stays on this device and nobody reads it.'
      : `This goes to the people who look after Bucket List, with the ${thing}. Whoever wrote it isn’t told who reported it.`,
    notBlocked: thing === 'comment' ? 'You won’t see this comment again.' : 'You won’t see this list in Discover again. A copy you already took stays in your lists.',
    done: flags.demoBackend ? 'Noted on this device. In this preview nobody reads reports.' : 'Thank you. Your report has been sent.',
  };
}
