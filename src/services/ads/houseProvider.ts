import type { AdPlacement } from './policy';
import type { Ad, AdProvider } from './types';

const WHY =
  'This is a notice from Bucket List about Bucket List. Nobody paid for it, and nothing about you or your lists was used to choose it.';

const NOTICES: Record<AdPlacement, Ad[]> = {
  'discover-results': [
    {
      id: 'house-full-set',
      from: 'Bucket List',
      headline: 'One list, several outfits',
      body: 'Films as a pile of video tapes. Books as a library card. Have a look through the membership catalogue.',
      action: 'Open the catalogue',
      href: '/premium',
      why: WHY,
    },
  ],
  'friends-feed-end': [
    {
      id: 'house-community',
      from: 'Bucket List',
      headline: 'Borrow a list',
      body: 'Some lists are already typed out. Save a copy and start ticking.',
      action: 'Browse community lists',
      href: '/discover',
      why: WHY,
    },
  ],
};

/**
 * The app's own notices. Nothing third-party, no network call, and nothing
 * stored: a hidden notice stays hidden until the app is next opened.
 */
export function createHouseAdProvider(): AdProvider {
  const hidden = new Set<string>();
  return {
    id: 'house',
    consent: async () => 'not-needed',
    load: async (placement) => NOTICES[placement].find((ad) => !hidden.has(ad.id)) ?? null,
    hide: (adId) => {
      hidden.add(adId);
    },
  };
}

/** The provider in use. Swap this for a real one: see README.md. */
export const adProvider: AdProvider = createHouseAdProvider();
