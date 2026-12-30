import type { AdPlacement } from './policy';

/**
 * Whether this person has agreed to advertising storage.
 * - `not-needed`: the provider stores and reads nothing for advertising.
 * - `unknown`: not asked yet. Treated exactly like `refused`.
 */
export type AdConsent = 'not-needed' | 'unknown' | 'granted' | 'refused';

/** One advertisement, ready to draw. Text only: no image, video or motion. */
export interface Ad {
  id: string;
  /** Who it is from. Shown after the word "Ad". */
  from: string;
  headline: string;
  body: string;
  action: string;
  /** A route inside the app. Outside links need a new, reviewed code path. */
  href: string;
  /** The honest answer to "Why this ad?" */
  why: string;
}

/**
 * Where advertisements come from. The slot decides whether one may be shown;
 * a provider only supplies it. See README.md before writing a second one.
 */
export interface AdProvider {
  id: string;
  consent(): Promise<AdConsent>;
  /** Only ever called when `consent()` is `granted` or `not-needed`. Null when there is nothing to show. */
  load(placement: AdPlacement): Promise<Ad | null>;
  /** This person does not want to see this one again. */
  hide(adId: string): void;
  /** Tell the network about a bad ad. Required for anything third-party. */
  report?(adId: string): Promise<void>;
}
