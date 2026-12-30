/**
 * A small word filter for text other people will see.
 *
 * It is a mechanism, not a policy: `NO_BLOCKED_TERMS` is deliberately empty.
 * Whoever runs the service supplies a maintained list (ideally server-side, so
 * it can change without an app update). The filter complements reporting and
 * blocking; it does not replace them.
 */
import { foldForSearch, skeleton, wordsOf } from './text';

export interface TextFilterRules {
  /** Whole words (not parts of words) that are refused. */
  blockedTerms: readonly string[];
  /** More web addresses than this looks like advertising. */
  maxLinks: number;
}

export const NO_BLOCKED_TERMS: readonly string[] = [];

export const DEFAULT_FILTER_RULES: TextFilterRules = {
  blockedTerms: NO_BLOCKED_TERMS,
  maxLinks: 1,
};

export type FilterVerdict =
  | { ok: true }
  /** `rule` says which rule was broken, so the person can be told why. */
  | { ok: false; rule: 'blocked-term' | 'too-many-links' };

const LINK = /(?:https?:\/\/|www\.)\S+/gi;

/** Has a web address in it. */
export const hasLink = (text: string): boolean => text.search(LINK) >= 0;

/**
 * Check text against the rules. Terms match whole words only, ignoring case,
 * accents and look-alike characters, so innocent words that merely contain a
 * blocked one are never refused.
 */
export function checkText(
  text: string,
  rules: TextFilterRules = DEFAULT_FILTER_RULES,
): FilterVerdict {
  if (rules.blockedTerms.length > 0) {
    const words = wordsOf(foldForSearch(text), '@$!|').flatMap((word) => [
      skeleton(word),
      // "word!" is the word with an exclamation mark, not a letter l.
      skeleton(word.replace(/^[!|]+|[!|]+$/g, '')),
    ]);
    const blocked = new Set(rules.blockedTerms.map(skeleton));
    if (words.some((word) => blocked.has(word))) return { ok: false, rule: 'blocked-term' };
  }
  if ((text.match(LINK) ?? []).length > rules.maxLinks) {
    return { ok: false, rule: 'too-many-links' };
  }
  return { ok: true };
}
