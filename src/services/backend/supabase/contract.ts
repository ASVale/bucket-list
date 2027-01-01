/**
 * What the three parts of the server need of each other (docs/server-plan.md).
 * Types only, so that any of them can import it without importing the others.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type { CollectionId } from '@/core';

import type { AuthArea, MyProfile, ProfileUpdate, Result, UserId } from '../types';

/**
 * The lists (`src/services/sync`): the only thing that writes lists, items, ticks,
 * notes and ratings to the server, and that puts what is there on the device.
 *
 * The backend makes lists there itself in a few cases, where the database has one
 * function for the whole of it: a list put in a group, a copy kept, a community list
 * saved. It calls `syncNow` before, and does not go on if that fails, so that nothing
 * waiting on the device is overtaken; and again after, to find them on the device.
 */
export interface ListSync {
  /** For somebody whose account is finished. Calling it again for the same person does nothing. */
  startSync(client: SupabaseClient, userId: UserId): Promise<void> | void;
  /** The lists stay on the device. */
  stopSync(): Promise<void> | void;
  /**
   * Send what is waiting, then fetch what is new. Resolves once both are done: true if they
   * were, false if not (no connection, say). Never throws. Joins one that is under way only
   * if that one began after this was asked for.
   */
  syncNow(): Promise<boolean>;
  /** The `trackers` row of a list on this device; null if it has none yet. */
  trackerIdOf(listId: CollectionId): string | null;
  /** The list on this device that is that `trackers` row; null if it is not here. */
  listIdOf(trackerId: string): CollectionId | null;
}

/**
 * What somebody has answered so far while signing up. The database takes it all at once
 * (`complete_sign_up`), so `profiles.update` keeps it here until `auth.confirmAgeAndTerms`.
 */
export interface SignUpDraft {
  get(userId: UserId): ProfileUpdate;
  add(userId: UserId, changes: ProfileUpdate): void;
  clear(): void;
}

/** What `auth.ts` is given. */
export interface AuthNeeds {
  client: SupabaseClient;
  draft: SignUpDraft;
  /**
   * The profile as the database has it, or an unfinished one with the draft on it. Throws
   * a `Refusal` when it cannot be asked for: with no connection, that is `offline`.
   */
  myProfile(): Promise<MyProfile>;
  /** Using the app without an account: `LocalBackend` with nobody invented in it. */
  guest: AuthArea;
  /** For sending what is waiting before signing out. */
  sync: Pick<ListSync, 'syncNow'>;
  /** Take the invented people and what came with them off a device that had the demo. */
  putAwayDemo(): Promise<Result<null>>;
  /** Whether there is any of the demo to put away. */
  demoLeft(): Promise<boolean>;
}
