/** Community lists published by demo people, beside the official ones. */
import type { Collection, ListKind, Wording } from '@/core';

import type { CommunityIndexEntry } from './community';

const DAY = 86_400_000;

function list(
  id: string,
  authorId: string,
  daysAgo: number,
  title: string,
  description: string,
  kind: ListKind,
  interests: string[],
  wording: Wording,
  titles: string[],
): CommunityIndexEntry & { publishedAgoMs: number } {
  const collection: Collection = {
    id,
    title,
    kind,
    formId: 'plain',
    ranked: kind !== 'checklist',
    wording,
    items: titles.map((item) => ({
      id: item.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      title: item,
    })),
  };
  return {
    id, title, description, kind, formId: 'plain', wording, interests, authorId,
    itemCount: titles.length,
    publishedAgoMs: daysAgo * DAY,
    load: async () => collection,
  };
}

export const demoLists = [
  list(
    'demo-list-rainy-sunday', 'demo-fergus-fix', 6, 'Rainy Sunday jobs',
    'Small things around the house that take under an hour and feel much bigger.',
    'checklist', ['diy'], { done: 'sorted', todo: 'to do', noun: 'job' },
    ['Oil the squeaky hinge', 'Bleed the radiators', 'Test the smoke alarms', 'Tighten the loose door handle',
      'Clean the extractor filter', 'Fill the picture hook holes', 'Label the fuse box', 'Sort the drawer of cables',
      'Descale the shower head', 'Sharpen the kitchen knives'],
  ),
  list(
    'demo-list-allotment', 'demo-bea-and-beans', 15, 'First year on an allotment',
    'What I wish I had been told. Not everything, just enough to get you to the first potato.',
    'journey', ['gardening', 'nature'], { done: 'done', todo: 'to do', noun: 'step' },
    ['Meet the neighbours', 'Draw the plot on paper', 'Clear one bed, not all of them', 'Start a compost heap',
      'Set up a water butt', 'Plant first early potatoes', 'Sow broad beans', 'Put up a bean frame',
      'Eat something you grew', 'Give away courgettes', 'Sow a green manure for winter'],
  ),
  list(
    'demo-list-picnic', 'demo-lottie-walks', 23, 'A picnic nobody regrets',
    'Packed, forgotten and re-packed enough times to know.',
    'checklist', ['walking', 'cooking'], { done: 'packed', todo: 'to pack', noun: 'thing' },
    ['Blanket with a waterproof side', 'Bread', 'Something to put on the bread', 'A sharp knife with a cover',
      'Tomatoes', 'Something sweet', 'Flask of tea', 'Water', 'Napkins', 'Bag for the rubbish', 'A jumper each', 'Sun cream'],
  ),
  list(
    'demo-list-days-out', 'demo-yuki-wanders', 34, 'A good day in any city',
    'My checklist for somewhere new. Works in most places with a river.',
    'set', ['cities', 'travel', 'art'], { done: 'done', todo: 'to do', noun: 'thing' },
    ['Walk across a bridge at dusk', 'Eat where there is a queue of locals', 'Go up something tall',
      'Visit the smallest museum', 'Ride a tram to the last stop', 'Buy a postcard and send it',
      'Sit in a square for an hour', 'Learn how to say thank you', 'Find the best pastry'],
  ),
];
