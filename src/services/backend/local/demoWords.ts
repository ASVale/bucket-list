/** What the demo people thought of things on their groups' lists. Invented, like the people. */
import { beginRating, commitRating, scoreOf, type CollectionId, type ItemId, type Ratings, type Sentiment, type Words } from '@/core';

import { fraction } from './hash';

/** By username, then the list a group's was made from, then the thing. The feeling is given where the words need one. */
const written: Record<string, Partial<Record<CollectionId, Record<ItemId, readonly [feeling: Sentiment | null, note: string]>>>> = {
  rachel_m: {
    films: {
      'past-lives': ['loved', 'I was fine until the taxi. Then I was not fine at all.'],
      dune: ['liked', 'Two hours of sand and I would go again tomorrow.'],
      barbie: ['loved', 'America Ferrera deserved a standing ovation and she got one from row F.'],
      'knives-out': ['loved', 'Still thinking about that jumper.'],
      oppenheimer: ['meh', 'Three hours. I counted.'],
      'hot-fuzz': ['loved', 'Better every time. The swan is the best actor in it.'],
      jaws: ['liked', 'Watched most of it through my scarf.'],
      'paddington-2': [null, 'Seen it four times. Never once without crying.'],
    },
    tv: {
      fleabag: ['loved', 'The fox. That is all.'],
      succession: ['loved', 'Dreadful people. I miss them every Sunday.'],
      'the-crown': ['liked', 'Mostly here for the curtains.'],
      detectorists: ['loved', 'Like a warm bath with a metal detector in it.'],
    },
    restaurants: {
      'casa-del-tejon-azul': ['loved', 'Order two lots of croquetas. Learn from us.'],
      'chez-hedgehog': ['liked', 'I ate your pudding as well. No regrets.'],
      'marmalade-and-mortar': ['loved', 'Sit by the oven if it is cold out.'],
    },
    recipes: {
      'dal-makhani': ['loved', 'Even better the next day, cold, from the pan.'],
      'fish-pie': ['liked', 'Peas in it, not beside it. I will not be moved.'],
    },
    pubs: {
      'the-harp': ['loved', 'Go up the back stairs. Nobody knows about the back stairs.'],
      'the-george': ['liked', 'Best on a wet Tuesday with the gallery to yourself.'],
      'the-blackfriar': ['loved', 'Look up. Everyone forgets to look up.'],
      'ye-olde-mitre': ['loved', 'Smallest door in London, biggest cheese toastie.'],
    },
  },
  priya_outdoors: {
    pubs: {
      'the-mayflower': ['loved', 'Get the table on the jetty and mind the tide.'],
      'the-dove': ['loved', 'Six miles along the river to get here, and worth all of them.'],
      'the-harp': ['liked', 'Standing room only, but what standing room.'],
    },
  },
  joss_and_dog: {
    pubs: {
      'the-mayflower': ['liked', 'Water bowl by the door. The dog gives it a ten.'],
      'the-spaniards-inn': ['loved', 'Muddy paws welcome, and there is a fire to dry them at.'],
      'the-anchor': ['meh', 'Lovely view. The dog and I could not hear ourselves think.'],
    },
  },
};

/** How they felt about something they did: three in four get a rating, the same one every time. */
export function feelingAbout(key: string): Sentiment | null {
  const feeling = fraction(`${key}#feeling`);
  return feeling >= 0.75 ? null : feeling < 0.35 ? 'loved' : feeling < 0.65 ? 'liked' : 'meh';
}

/**
 * Their ratings of what they have done on a list, and their notes about what is on it.
 * @param done what they have done, with how it was where that is known already
 */
export function demoWords(
  { id, username }: { id: string; username: string }, listId: CollectionId, done: ReadonlyMap<ItemId, Sentiment | null>,
): Record<ItemId, Words> {
  const own = Object.hasOwn(written, username) ? (written[username][listId] ?? {}) : {};
  const said = (itemId: ItemId) => (Object.hasOwn(own, itemId) ? own[itemId] : null);
  const order = (itemId: ItemId) => fraction(`${id}:${listId}:${itemId}#rank`);
  let ratings: Ratings = { loved: [], liked: [], meh: [] };
  const felt = new Map<ItemId, Sentiment>();
  for (const itemId of [...done.keys()].sort((a, b) => order(a) - order(b))) {
    const sentiment = said(itemId)?.[0] ?? done.get(itemId);
    if (!sentiment) continue;
    felt.set(itemId, sentiment);
    ratings = commitRating(ratings, { ...beginRating(ratings, itemId, sentiment), lo: ratings[sentiment].length });
  }
  const words: Record<ItemId, Words> = {};
  for (const [itemId, sentiment] of felt) words[itemId] = { sentiment, score: scoreOf(ratings, itemId) };
  // A note about something done waits until it is; one that is only hoping does not.
  for (const [itemId, [feeling, note]] of Object.entries(own)) {
    if (feeling === null || done.has(itemId)) words[itemId] = { ...words[itemId], note };
  }
  return words;
}
