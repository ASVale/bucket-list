/** What to say when something is wrong, and how a code is said to arrive. */
import { LIMITS, maskEmail } from '@/core';
import type { BackendError, CodeRequest, FieldReason } from '@/services/backend';

/** "24 seconds", "about 5 minutes": never less than there is left. */
export function waitWords(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 90) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60 ? `about ${minutes} minutes` : 'about an hour';
}

/** Failures that have nothing to do with what was typed. */
export function generalProblem(error: BackendError): string {
  switch (error.kind) {
    case 'offline':
      return 'You seem to be offline. Try again when you have a signal; nothing you typed is lost.';
    case 'rate-limited':
      return `That’s a lot of tries. You can have another go in ${waitWords(error.retryAfterMs)}.`;
    case 'not-allowed':
      if (error.reason === 'needs-invitation') {
        return 'The invitation you came with doesn’t work any more. Ask whoever sent it for another, and open that.';
      }
      return 'Something went wrong at our end. Try again in a moment.';
    case 'not-signed-in':
      return 'You have been signed out. Go back and sign in again.';
    default:
      return 'Something went wrong at our end. Try again in a moment.';
  }
}

export function emailProblem(reason: FieldReason | undefined): string {
  if (reason === 'empty') return 'Type your email address first.';
  if (reason === 'too-long') return 'That is longer than an email address can be.';
  return 'That doesn’t look like an email address. It needs a name, an @ and an ending, like jo@example.com.';
}

export function codeProblem(error: BackendError): string {
  if (error.kind !== 'invalid') return generalProblem(error);
  const { triesLeft } = error;
  switch (error.fields.code) {
    case 'wrong-code':
      return triesLeft === 1
        ? 'That isn’t the code. One try left before you need a new one.'
        : `That isn’t the code. ${triesLeft} tries left.`;
    case 'too-many-tries':
      return 'That was the last try on this code. Ask for a new one below.';
    case 'expired-code':
      return 'This code has run out. Ask for a new one below.';
    default:
      return 'The code is six digits.';
  }
}

export function usernameProblem(reason: FieldReason): string {
  switch (reason) {
    case 'empty':
      return 'Choose a username.';
    case 'too-short':
      return `A little longer: at least ${LIMITS.usernameMin} characters.`;
    case 'too-long':
      return `A little shorter: ${LIMITS.username} characters at most.`;
    case 'bad-characters':
      return 'Letters a to z, numbers and underscores only. No spaces.';
    case 'needs-a-letter':
      return 'It needs at least one letter.';
    case 'reserved':
      return 'That one is set aside for the app. Try another.';
    case 'looks-official':
      return 'That could be mistaken for us. Try another.';
    case 'taken':
      return 'Somebody has that one already.';
    default:
      return 'That one can’t be used. Try another.';
  }
}

export function nameProblem(reason: FieldReason): string {
  switch (reason) {
    case 'empty':
      return 'Write a name for the card. It needn’t be your real one.';
    case 'too-long':
      return `${LIMITS.displayName} characters is the most that fits.`;
    case 'looks-official':
      return 'That could be mistaken for us. Try another.';
    default:
      return 'That name can’t be used. Try another.';
  }
}

/** The one place that says how a code reaches someone. */
export function deliveryWords(delivery: CodeRequest['delivery'], email: string) {
  return delivery === 'demo-inbox'
    ? {
        lead: 'The code is in the demo inbox just below.',
        resent: 'There is a new code in the demo inbox. The old one no longer works.',
      }
    : {
        lead: `We’ve emailed a code to ${maskEmail(email)}.`,
        resent: `We’ve emailed a new code to ${maskEmail(email)}. The old one no longer works.`,
      };
}
