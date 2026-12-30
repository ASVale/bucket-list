/**
 * Checks on everything a person can type about themselves or to others. Each
 * returns the cleaned-up value to store, or a reason a screen can turn into a
 * sentence. Text is always stored and shown as plain text.
 */
import { checkText, DEFAULT_FILTER_RULES, type TextFilterRules } from './filter';
import { INTERESTS } from './interests';
import { isReservedUsername, looksOfficial } from './names';
import { lengthOf, normaliseLine, normaliseParagraphs } from './text';

/** Lengths in characters. From the privacy and security rules in the docs. */
export const LIMITS = {
  usernameMin: 3,
  username: 20,
  displayName: 40,
  bio: 160,
  note: 2000,
  comment: 500,
  listTitle: 60,
  itemTitle: 120,
  communityDescription: 280,
  groupName: 40,
  reportDetails: 500,
  email: 254,
  interests: 24,
} as const;

export type InvalidReason =
  | 'empty'
  | 'too-short'
  | 'too-long'
  /** Username: something other than a–z, 0–9 and underscore. */
  | 'bad-characters'
  /** Username: only digits and underscores. */
  | 'needs-a-letter'
  | 'reserved'
  /** Pretends to be the app or its staff. */
  | 'looks-official'
  /** Contains a word the filter refuses. */
  | 'blocked-term'
  | 'too-many-links'
  /** Not shaped like an email address (or an id of the wrong shape). */
  | 'malformed'
  | 'unknown-interest';

export type Checked<T> = { ok: true; value: T } | { ok: false; reason: InvalidReason };

const pass = <T>(value: T): Checked<T> => ({ ok: true, value });
const fail = (reason: InvalidReason): { ok: false; reason: InvalidReason } => ({
  ok: false,
  reason,
});

/** Trim, lower-case and drop a leading "@", as people often type one. */
export function normaliseUsername(input: string): string {
  return normaliseLine(input).replace(/^@/, '').toLowerCase();
}

export function validateUsername(
  input: string,
  rules: TextFilterRules = DEFAULT_FILTER_RULES,
): Checked<string> {
  const username = normaliseUsername(input);
  if (!username) return fail('empty');
  if (!/^[a-z0-9_]+$/.test(username)) return fail('bad-characters');
  if (username.length < LIMITS.usernameMin) return fail('too-short');
  if (username.length > LIMITS.username) return fail('too-long');
  if (!/[a-z]/.test(username)) return fail('needs-a-letter');
  if (isReservedUsername(username)) return fail('reserved');
  if (looksOfficial(username)) return fail('looks-official');
  const verdict = checkText(username, rules);
  return verdict.ok ? pass(username) : fail(verdict.rule);
}

interface TextOptions {
  max: number;
  optional?: boolean;
  paragraphs?: boolean;
  rules?: TextFilterRules;
}

function validateText(input: string, options: TextOptions): Checked<string> {
  const text = options.paragraphs ? normaliseParagraphs(input) : normaliseLine(input);
  if (!text) return options.optional ? pass('') : fail('empty');
  if (lengthOf(text) > options.max) return fail('too-long');
  const verdict = checkText(text, options.rules);
  return verdict.ok ? pass(text) : fail(verdict.rule);
}

export function validateDisplayName(input: string, rules?: TextFilterRules): Checked<string> {
  const checked = validateText(input, { max: LIMITS.displayName, rules });
  return checked.ok && looksOfficial(checked.value) ? fail('looks-official') : checked;
}

/** A bio may be empty (which removes it). */
export function validateBio(input: string, rules?: TextFilterRules): Checked<string> {
  return validateText(input, { max: LIMITS.bio, optional: true, paragraphs: true, rules });
}

export function validateComment(input: string, rules?: TextFilterRules): Checked<string> {
  return validateText(input, { max: LIMITS.comment, paragraphs: true, rules });
}

export function validateGroupName(input: string, rules?: TextFilterRules): Checked<string> {
  return validateText(input, { max: LIMITS.groupName, rules });
}

export function validateListTitle(input: string, rules?: TextFilterRules): Checked<string> {
  return validateText(input, { max: LIMITS.listTitle, rules });
}

export function validateItemTitle(input: string, rules?: TextFilterRules): Checked<string> {
  return validateText(input, { max: LIMITS.itemTitle, rules });
}

/** The description of a published list. May be empty. */
export function validateDescription(input: string, rules?: TextFilterRules): Checked<string> {
  return validateText(input, {
    max: LIMITS.communityDescription,
    optional: true,
    paragraphs: true,
    rules,
  });
}

/** Optional extra words on a report. Never filtered: it may quote the problem. */
export function validateReportDetails(input: string): Checked<string> {
  return validateText(input, {
    max: LIMITS.reportDetails,
    optional: true,
    paragraphs: true,
    rules: { blockedTerms: [], maxLinks: Infinity },
  });
}

/**
 * Is this shaped like an email address? Syntax only: the sign-in code is what
 * proves it exists and belongs to the person. Lower-cased, so one address
 * cannot make two accounts.
 */
export function validateEmail(input: string): Checked<string> {
  const email = normaliseLine(input).toLowerCase();
  if (!email) return fail('empty');
  if (email.length > LIMITS.email) return fail('too-long');
  const at = email.lastIndexOf('@');
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const localOk =
    at > 0 && local.length <= 64 && /^[^\s@"(),:;<>[\]\\]+$/.test(local) && !/^\.|\.\.|\.$/.test(local);
  const domainOk =
    /^(?:[a-z0-9\u00a1-\uffff](?:[a-z0-9\u00a1-\uffff-]{0,61}[a-z0-9\u00a1-\uffff])?\.)+[a-z0-9\u00a1-\uffff-]{2,63}$/.test(domain) &&
    !/\.\d+$/.test(domain);
  return localOk && domainOk ? pass(email) : fail('malformed');
}

/** Interest ids: known ones only, without repeats. May be empty. */
export function validateInterests(input: readonly string[]): Checked<string[]> {
  const ids = [...new Set(input)];
  if (ids.length > LIMITS.interests) return fail('too-long');
  return ids.every((id) => INTERESTS.some((interest) => interest.id === id))
    ? pass(ids)
    : fail('unknown-interest');
}

/** Avatar, title and badge ids are owned by other modules: check shape only. */
export function validatePlainId(input: string): Checked<string> {
  return /^[a-z0-9][a-z0-9_-]{0,59}$/i.test(input) ? pass(input) : fail('malformed');
}

/** "jo.bloggs@example.com" → "j•••@example.com": enough to recognise, no more. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '•••';
  return `${Array.from(email)[0]}•••${email.slice(at)}`;
}
