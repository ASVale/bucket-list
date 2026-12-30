/** More than any name there is likely to be. The exact limit is Letterboxd's business. */
const LONGEST = 40;

/**
 * A member's name out of what was typed: "dave", "@dave" or the address of the
 * profile. Null if it could not be one. Letters, digits and underscores only, so
 * that nothing typed can reach any other address.
 */
export function readUsername(typed: string): string | null {
  const text = typed.trim().replace(/^(?:https?:\/\/)?(?:www\.)?letterboxd\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
  return new RegExp(`^[a-z0-9_]{1,${LONGEST}}$`, 'i').test(text) ? text.toLowerCase() : null;
}

/** The one address that is ever asked for. */
export const feedAddress = (username: string): string => `https://letterboxd.com/${encodeURIComponent(username)}/rss/`;
