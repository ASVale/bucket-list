/** What the demo people have said. Invented, like the people. */
import { visitorsBooks, type Line } from './demoVisitors';
import { PEOPLE } from './people';
import { ownValue } from './state';

export interface DemoComment {
  id: string;
  authorId: string;
  body: string;
  /** How long before the demo data was made. */
  daysAgo: number;
}

/** On single things. Keys as made by `commentTargetKey`, with the list that a group's was made from. "group-rachel" is Rachel's and the user's. */
const written: Record<string, Line[]> = {
  'item:group:group-rachel:films:past-lives': [
    ['rachel_m', 12, 'I keep thinking about the ending. Can we watch it again in the spring?'],
  ],
  'item:group:group-rachel:films:paddington-2': [
    ['rachel_m', 5, 'This one next please. I need marmalade in my life.'],
    ['rachel_m', 4, 'I will bring the sandwiches.'],
  ],
  'item:group:group-rachel:films:oppenheimer': [
    ['rachel_m', 20, 'My legs have only just recovered.'],
  ],
  'item:group:group-rachel:films:aftersun': [
    ['rachel_m', 9, 'Mina says bring tissues.'],
  ],
  'item:group:group-rachel:pubs:the-spaniards-inn': [
    ['rachel_m', 7, 'Saving this one for a proper cold day. Fire, stew, no phones.'],
  ],
  'item:group:group-pub-walk:pubs:the-mayflower': [
    ['joss_and_dog', 6, 'Start here, finish at The Angel? It is barely ten minutes.'],
    ['priya_outdoors', 6, 'Yes, and I am ordering chips at both.'],
  ],
  'item:user:demo-tomasz-goes:pubs:the-royal-oak': [
    ['joss_and_dog', 11, 'You went without me?'],
    ['tomasz_goes', 11, 'You were at the vet with the dog!'],
  ],
  'item:user:demo-priya-outdoors:swims:hampstead-ponds': [
    ['gwen_tides', 15, 'Which month? I am trying to be brave about November.'],
    ['priya_outdoors', 14, 'October. November is for people like you.'],
  ],
};

/** Keys of the visitors' books, which are in `demoVisitors.ts`. */
const BOOK = 'community:';

const idByUsername = new Map(PEOPLE.map((person) => [person.username, person.id]));

export function demoCommentsOn(key: string): DemoComment[] {
  const lines = ownValue(written, key) ?? (key.startsWith(BOOK) ? ownValue(visitorsBooks, key.slice(BOOK.length))?.lines : undefined);
  return (lines ?? []).map(([username, daysAgo, body], index) => ({
    id: `demo-comment-${key}-${index}`,
    authorId: idByUsername.get(username)!,
    body,
    // A few hours' spread, so two on one day are in the order written here.
    daysAgo: daysAgo - index * 0.05,
  }));
}

/** Who wrote one of the comments above, from its id. */
export function demoCommentAuthor(id: string): string | null {
  const key = /^demo-comment-(.+)-\d+$/.exec(id)?.[1];
  return demoCommentsOn(key ?? '').find((one) => one.id === id)?.authorId ?? null;
}

/** What Rachel says back when the user comments on something they share. */
export const RACHEL_REPLIES = [
  'Ha, agreed.',
  'You say that every time and you are right every time.',
  'I was just about to say the same thing.',
];

/** And on one of their films. */
export const RACHEL_FILM_REPLIES = [
  ...RACHEL_REPLIES,
  'Adding that to the reasons we should watch it soon.',
  'Friday? I will get the popcorn.',
];

/** What somebody passing writes under the user's entry in a visitors' book. */
export const VISITOR_REPLIES = [
  'Same here. It is a good one to come back to.',
  'That has just moved up my own list, thank you.',
  'Glad it is not only me.',
  'Now I want to start this again from the top.',
  'Good to know. I was wondering about exactly that.',
];
