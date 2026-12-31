/** For Settings, About, Sources: who the looked-up facts and pictures come from. */
import pubs from '@/data/artworkLinks/pubs.json';

import { TMDB_CREDIT } from './clean';

export const LOOKUP_CREDITS: readonly { name: string; url: string; line: string }[] = [
  { name: 'TVmaze', url: 'https://www.tvmaze.com', line: 'TV series and their pictures. Shared under CC BY-SA.' },
  { name: 'Open Library', url: 'https://openlibrary.org', line: 'Books and their covers. A cover belongs to its publisher.' },
  { name: 'Wikipedia', url: 'https://en.wikipedia.org', line: 'Films and their posters. Text shared under CC BY-SA; a poster belongs to the film’s owners.' },
  { name: 'Wikidata', url: 'https://www.wikidata.org', line: 'Running times and directors. Public domain (CC0).' },
  { name: 'TMDB', url: 'https://www.themoviedb.org', line: TMDB_CREDIT },
  { name: 'TheSportsDB', url: 'https://www.thesportsdb.com', line: 'Football club badges. A badge belongs to its club.' },
  { name: 'Wikimedia Commons', url: 'https://commons.wikimedia.org', line: 'Pictures of pubs, each by the photographer named below.' },
];

/** One line a photograph, as its licence asks. */
export const PHOTO_CREDITS: readonly { title: string; credit: string; url: string }[] = Object.values(
  pubs as Record<string, { title: string; credit: string; sourceUrl: string }>,
).map(({ title, credit, sourceUrl }) => ({ title, credit, url: sourceUrl }));
