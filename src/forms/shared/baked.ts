import type { Picture } from './picture';

/**
 * Sheets painted ahead of time, when the app is built (`scripts/bake`), so that
 * the first time anybody opens a list its artwork is fetched instead of being
 * painted. Only a browser has them (`baked.web.ts`): on a phone every sheet is
 * painted there, as it always was.
 */
export interface Baked {
  /** Start fetching a form's artwork: its list has just been pressed. */
  fetchFor(form: string): void;
  /**
   * The style picker is open on a computer, showing lists on a drawn phone this wide: look in
   * its packs and the phone's too, whatever the window. Returns the way to stop.
   */
  forPicker(width: number): () => void;
  /** The sheet of this name, once it is in. Null if it was not made ahead or cannot be had: paint it. Never rejects. */
  find(key: string): Promise<Picture | null>;
}

export const baked: Baked | null = null;
