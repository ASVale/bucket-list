/**
 * Where news of somebody's films comes from. There is one source today, the
 * public feed. One that signs in to Letterboxd's own API would implement this
 * too, and nothing outside this folder would change: `docs/letterboxd.md`.
 */
import type { DiaryLine } from '@/core/letterboxd';

export type Trouble =
  /** Nobody by that name. */
  | 'unknown'
  /** It would not say: a private diary, or the app being turned away. */
  | 'closed'
  /** Too many people asking, or a fault at their end. */
  | 'busy'
  /** No answer. */
  | 'offline'
  /** An answer, but not one that can be read. */
  | 'changed';

export type Latest = { ok: true; lines: DiaryLine[] } | { ok: false; trouble: Trouble };

export interface FilmSource {
  /** False where it can never work, as in a browser. */
  works: boolean;
  /** The latest of a member's diary, newest first. Never throws. */
  latest(username: string): Promise<Latest>;
}
