/**
 * A small word filter for text other people will see.
 *
 * It is a mechanism, not a policy: `NO_BLOCKED_TERMS` is deliberately empty.
 * Whoever runs the service supplies a maintained list (ideally server-side, so
 * it can change without an app update). The filter complements reporting and
 * blocking; it does not replace them.
 */
import { publicDetails } from '../recipes/clean';
import type { Item } from '../types';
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

/**
 * A web address: anything with "://" in it, anything after "www.", and a bare name
 * such as "example.com". Bare names go by their ending, so that "St. John", "9.30"
 * and "v1.2" are left alone. An ending that is also a word ("it", "live") counts only
 * with something after a slash, as in "youtu.be/x": people do miss the space after a
 * full stop. A place named after a website ("Swansea.com Stadium") is a place. The same
 * as `private.is_unsafe_print` in the database (migration 0013), which is why spaces are
 * named one by one: \s means different ones there.
 */
export const LINK =
  /(?:[a-z]:\/\/|www\.)[^\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+|[a-z0-9]\.(?:com|net|org|info|biz|edu|gov|co|uk|eu|ie|de|fr|nl|pl|ru|cn|jp|br|ca|au|nz|io|ai|gg|ly|tv|xyz|dev|app)(?![a-z0-9\u00C0-\u024F]| (?:stadium|arena|park|theatre|hall|oval))[^\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]*|[a-z0-9]\.(?:me|us|to|be|it|es|se|no|at|is|in|so|my|am|ch|st|sh|gl|gle|link|live|club|top|shop|store|site|online|space|fun|icu|zip|mov|page|blog|news)\/[^\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+/gi;

/** Has a web address in it. */
export const hasLink = (text: string): boolean => text.search(LINK) >= 0;

/**
 * A web address in any of an item's small print, where nobody expects to follow
 * one: not allowed on a list everybody can see. Where a recipe came from is not
 * looked at, because strangers are not shown it.
 */
export function hasLinkInSmallPrint({ subtitle, group, tags, facts, details }: Item): boolean {
  const recipe = publicDetails(details);
  return hasLink([
    subtitle, group, ...(tags ?? []), ...Object.entries(facts ?? {}).flat(),
    ...(recipe?.ingredients.flatMap(({ quantity, name }) => [quantity, name]) ?? []), ...(recipe?.method ?? []),
    // On lines of their own, so that two parts never read as one.
  ].join('\n'));
}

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
