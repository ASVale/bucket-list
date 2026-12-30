import { FREE, type Entitlements } from './types';

/**
 * Read a saved tier back. Anything malformed is free. While purchases are off
 * the only tier that can be genuine is a developer preview, so a saved
 * "purchase" is discarded rather than believed. A preview is believed only in
 * a development build with nothing on sale: anywhere else it would be a free
 * membership for whoever edits the file. When purchases come, the shop's
 * receipt decides and the saved copy is only a cache of it.
 */
export function restoreEntitlements(
  saved: unknown,
  purchasesOn: boolean,
  previewsAllowed: boolean = __DEV__,
): Entitlements {
  if (typeof saved !== 'object' || saved === null) return FREE;
  const { tier, source, since } = saved as Record<string, unknown>;
  if (tier !== 'full-set' && tier !== 'for-two') return FREE;
  if (source !== 'preview' && source !== 'purchase' && source !== 'partner') return FREE;
  if (source === 'preview' && (purchasesOn || !previewsAllowed)) return FREE;
  if (source !== 'preview' && !purchasesOn) return FREE;
  if (typeof since !== 'string' || Number.isNaN(Date.parse(since))) return FREE;
  return { tier, source, since };
}
