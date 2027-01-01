/** How it stands with the person's account, for Settings. Only ever in memory. */
import { create } from 'zustand';

import type { Refused } from './engine';

export type Trouble =
  /** Their sign-in is not taken any more. */
  | 'signed-out'
  /** The lists on this device are in somebody else's account. */
  | 'others-lists'
  /** There was no room for a copy of the lists, and without one they are not joined with an account. */
  | 'no-copy'
  /** The server answers, and not as it should. */
  | 'server'
  /** Some of what was written cannot be kept there: see `refused`. */
  | 'refused';

export interface SyncStatus {
  /** `off` when nobody is signed in to an account. */
  state: 'off' | 'saved' | 'saving' | 'offline' | 'problem';
  trouble: Trouble | null;
  refused: Refused[];
  /** The copy from before the first join, while there is one. */
  copy: { at: number; lists: number } | null;
}

export const NOTHING: SyncStatus = { state: 'off', trouble: null, refused: [], copy: null };

export const useSyncStatus = create<SyncStatus>()(() => NOTHING);
