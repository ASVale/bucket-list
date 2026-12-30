/** Names nobody may take, and names that pretend to be ours. */
import { skeleton, wordsOf } from './text';

/** Refused as a whole username (and in look-alike spellings). */
export const RESERVED_USERNAMES: readonly string[] = [
  'about', 'abuse', 'account', 'admin', 'administrator', 'anonymous', 'api', 'app',
  'billing', 'blog', 'bucket', 'bucketlist', 'bucket_list', 'community', 'contact',
  'deleted', 'developer', 'everyone', 'friends', 'guest', 'help', 'helpdesk', 'info',
  'legal', 'login', 'logout', 'mail', 'me', 'moderator', 'moderation', 'mods',
  'news', 'null', 'official', 'owner', 'postmaster', 'premium', 'press', 'privacy',
  'root', 'safety', 'security', 'settings', 'signup', 'staff', 'support', 'system',
  'team', 'terms', 'test', 'trust', 'undefined', 'unknown', 'user', 'username',
  'webmaster', 'www', 'you',
];

/**
 * Words that claim authority. Refused as any underscore-separated part of a
 * username ("admin_dan") or any word of a display name ("Official Dan"). They
 * are matched as whole words, so "badminton_fan" is fine.
 */
const AUTHORITY_WORDS = ['admin', 'administrator', 'moderator', 'official', 'staff', 'support'];

/** The product's own name is refused anywhere, with or without separators. */
const PRODUCT_NAME = 'bucketlist';

const reservedSkeletons = new Set(
  RESERVED_USERNAMES.map((name) => skeleton(name).replace(/_/g, '')),
);
const authoritySkeletons = new Set(AUTHORITY_WORDS.map(skeleton));
const productSkeleton = skeleton(PRODUCT_NAME);

/** Is this exactly a reserved name, or a look-alike of one ("supp0rt")? */
export function isReservedUsername(username: string): boolean {
  return reservedSkeletons.has(skeleton(username).replace(/_/g, ''));
}

/**
 * Does this name pretend to be the app or its staff? A basic guard: it catches
 * look-alike characters and obvious combinations, not every possible trick.
 */
export function looksOfficial(name: string): boolean {
  const words = wordsOf(skeleton(name));
  return (
    words.join('').includes(productSkeleton) || words.some((word) => authoritySkeletons.has(word))
  );
}
