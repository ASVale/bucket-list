/**
 * The invitation somebody came with, from when they open the link until they have an
 * account. Kept on the device, because the way there leads through Google's own pages and
 * back, and may be left and taken up again. Gone when it has been used, or when they give up.
 */
import { deviceStorage, INVITATION_KEY, type KeyValueStorage } from '../local/ports';

/** No link works for longer than this. */
const LIFETIME = 14 * 86_400_000;

export async function holdInvitation(code: string, storage: KeyValueStorage = deviceStorage, now = Date.now()): Promise<void> {
  await storage.setItem(INVITATION_KEY, JSON.stringify({ code, at: now }));
}

export async function heldInvitation(storage: KeyValueStorage = deviceStorage, now = Date.now()): Promise<string | null> {
  try {
    const { code, at } = JSON.parse((await storage.getItem(INVITATION_KEY)) ?? '{}') as { code?: unknown; at?: unknown };
    if (typeof code === 'string' && typeof at === 'number' && now - at < LIFETIME) return code;
  } catch {
    // Unreadable is the same as none.
  }
  return null;
}

export async function dropInvitation(storage: KeyValueStorage = deviceStorage): Promise<void> {
  await storage.removeItem(INVITATION_KEY);
}
