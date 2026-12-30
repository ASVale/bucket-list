import type { Agreed, Preference } from '../keyRules';
import type { ProviderId } from './types';

/**
 * Which map to show, and the sentence that says why. Pure: everything it goes
 * by is handed to it.
 *
 *  - Left to itself (`auto`): Google's map when there is a key, else Apple's
 *    on an iPhone or iPad, else our own drawing.
 *  - No request goes to Google or Apple before the person has said yes to the
 *    first-use notice: until then the drawing is shown and `ask` names whose
 *    notice to put up. A no is kept, and means the drawing.
 *  - A map that could not be shown falls back to the drawing, with the reason.
 */
export interface Deciding {
  platform: 'web' | 'ios' | 'android';
  hasKey: boolean;
  /** Where the key came from, only to word the sentence: one the person saved, or one given when the app was built. */
  keyFrom?: 'saved' | 'build';
  prefer: Preference;
  agreed: Agreed;
  failed?: { provider: ProviderId; why: string } | null;
}

export interface Decision {
  provider: ProviderId;
  /** Put the first-use notice for this map up; the drawing shows meanwhile. */
  ask: 'google' | 'apple' | null;
  /** One sentence for the person. */
  because: string;
}

const NAME = { google: 'Google’s map', apple: 'Apple’s map' } as const;

const drawn = (because: string, ask: Decision['ask'] = null): Decision => ({ provider: 'drawn', ask, because });

/** A reason from outside, as the end of a sentence. */
function tidy(why: string): string {
  const text = why.replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!text) return '';
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

export function decide({ platform, hasKey, keyFrom, prefer, agreed, failed }: Deciding): Decision {
  let want: 'google' | 'apple';
  /** True when nobody chose this map by name: the sentence then says how it came to be the one. */
  let fellTo = false;

  if (prefer === 'drawn') return drawn('Showing our own drawing, as you chose.');
  if (prefer === 'google') {
    if (!hasKey) return drawn('Showing our own drawing, because Google’s map needs a key and none has been added.');
    want = 'google';
  } else if (prefer === 'apple') {
    if (platform !== 'ios') return drawn('Showing our own drawing: Apple’s map only runs on an iPhone or iPad.');
    want = 'apple';
  } else if (hasKey) {
    want = 'google';
  } else if (platform === 'ios') {
    want = 'apple';
    fellTo = true;
  } else {
    return drawn('Showing our own drawing, because no Google key has been added.');
  }

  if (failed && failed.provider === want) {
    const why = tidy(failed.why);
    return drawn(`Showing our own drawing, because ${NAME[want]} could not be shown${why ? `: ${why}` : '.'}`);
  }
  if (agreed[want] === false) {
    return drawn(`Showing our own drawing, because you said no to ${NAME[want]}. You can change your mind here.`);
  }
  if (agreed[want] !== true) {
    return drawn(`Showing our own drawing until you have said whether ${NAME[want]} may be used.`, want);
  }

  if (want === 'google') {
    return {
      provider: 'google',
      ask: null,
      because: keyFrom === 'build' ? 'Showing Google’s map, with the key this copy of the app was built with.' : 'Showing Google’s map, with the key you added.',
    };
  }
  return {
    provider: 'apple',
    ask: null,
    because: fellTo ? 'Showing Apple’s map, because no Google key has been added.' : 'Showing Apple’s map, as you chose.',
  };
}
