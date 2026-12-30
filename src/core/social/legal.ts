import type { Checked } from './validate';

/**
 * Which terms and privacy notice the app shows now. An acceptance is recorded
 * against these, so change the version whenever the wording it names changes.
 * At most 40 characters (the database refuses more).
 */
export const TERMS_VERSION = 'draft-2026-12-29';
export const PRIVACY_NOTICE_VERSION = 'draft2-2026-12-29';

/** Letters, digits, `_` and `-`, at most 40: the database refuses anything else. */
export function validateNoticeVersion(input: string): Checked<string> {
  if (!input.trim()) return { ok: false, reason: 'empty' };
  if (input.length > 40) return { ok: false, reason: 'too-long' };
  return /^[a-z0-9][a-z0-9_-]*$/i.test(input) ? { ok: true, value: input } : { ok: false, reason: 'malformed' };
}

/**
 * Whether version `a` came before version `b`. Told by the date they end in, then
 * by the number of the draft ("draft" before "draft2"). False when it cannot be
 * told. The same rule is in `supabase/migrations/0009_privacy_notice.sql`.
 */
export function isEarlierVersion(a: string, b: string): boolean {
  const read = (version: string) => /^(.*?)(\d*)-(\d{4}-\d{2}-\d{2})$/.exec(version);
  const [one, two] = [read(a), read(b)];
  if (!one || !two) return false;
  if (one[3] !== two[3]) return one[3]! < two[3]!;
  return one[1] === two[1] && Number(one[2] || 1) < Number(two[2] || 1);
}

/**
 * Whether someone has yet to be told of the privacy notice shown now. Not when they
 * have seen a later one, on a device with a newer copy of the app.
 */
export function isNoticeNews(seen: string | null, current = PRIVACY_NOTICE_VERSION): boolean {
  return seen === null || (seen !== current && !isEarlierVersion(current, seen));
}
