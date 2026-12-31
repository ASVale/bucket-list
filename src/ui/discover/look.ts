import type { CommunityListSummary } from '@/services/backend/types';

/**
 * Discover's colours: pale blue at the head of the page, plain paper under it,
 * and one flat colour for every topic. A topic's colour is on its tile, behind
 * every list in it and at the head of its page, so it can be found again by eye.
 */
export const discover = {
  head: '#CFE0E7',
  /** Second lines, on the head and on the topic colours. */
  soft: '#4A5558',
} as const;

const TOPIC_COLOUR: Record<string, string> = {
  films: '#F5D793',
  tv: '#F7C6A4',
  books: '#F3BBB1',
  music: '#D8CDE9',
  gigs: '#F2BDCB',
  theatre: '#F4E08E',
  games: '#F6B7AF',
  art: '#BFE1E7',
  history: '#E8D8B0',
  restaurants: '#C8DAE4',
  cooking: '#F7D09C',
  pubs: '#F5DC86',
  travel: '#B8D5F0',
  cities: '#D6D3E8',
  walking: '#E2C8A6',
  swimming: '#AFE0D9',
  cycling: '#F7C9A4',
  football: '#BFDFAD',
  sport: '#DAE69C',
  nature: '#EACDB3',
  'theme-parks': '#F4BFCB',
  diy: '#CFDADD',
  gardening: '#B9DFBF',
  crafts: '#F0C9DD',
};

/** For a list nobody has given a topic. */
const NO_TOPIC = '#E4DFD2';

export const topicColour = (topic: string | undefined) => (topic && TOPIC_COLOUR[topic]) || NO_TOPIC;
export const colourOf = (list: Pick<CommunityListSummary, 'interests'>) => topicColour(list.interests[0]);
