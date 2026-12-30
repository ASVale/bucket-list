/**
 * What people can say they are into. Used to suggest community lists and
 * people, and to tag published lists. Ids are stored: never rename one.
 */
export interface Interest {
  id: string;
  name: string;
}

export const INTERESTS: readonly Interest[] = [
  { id: 'films', name: 'Films' },
  { id: 'tv', name: 'TV series' },
  { id: 'books', name: 'Books' },
  { id: 'music', name: 'Albums and music' },
  { id: 'gigs', name: 'Gigs and festivals' },
  { id: 'theatre', name: 'Theatre' },
  { id: 'games', name: 'Games' },
  { id: 'art', name: 'Art and museums' },
  { id: 'history', name: 'History' },
  { id: 'restaurants', name: 'Eating out' },
  { id: 'cooking', name: 'Cooking and baking' },
  { id: 'pubs', name: 'Pubs and bars' },
  { id: 'travel', name: 'Travel' },
  { id: 'cities', name: 'City breaks' },
  { id: 'walking', name: 'Walking and hills' },
  { id: 'swimming', name: 'Wild swimming' },
  { id: 'cycling', name: 'Cycling' },
  { id: 'football', name: 'Football' },
  { id: 'sport', name: 'Other sport' },
  { id: 'nature', name: 'Nature and wildlife' },
  { id: 'theme-parks', name: 'Theme parks' },
  { id: 'diy', name: 'DIY and home' },
  { id: 'gardening', name: 'Gardening' },
  { id: 'crafts', name: 'Making things' },
];
