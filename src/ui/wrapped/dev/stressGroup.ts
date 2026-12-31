/**
 * Development only: a made-up group's stat, bent to an awkward shape, as
 * `stress.ts` does for one person's.
 * `/dev/wrapped?group=richGroup&card=group-roll-call&try=long`.
 *
 * The words are said again for the new numbers wherever the engine can say
 * them, so a headline and its picture agree here too.
 */
import type { Credit, GroupStat, GroupWrapped, MemberRef } from '@/core/wrapped';
import { zoneOffset } from '@/core/rewards/calendar';
import { sayGroup, type Teller } from '@/core/wrapped/group/words';

import { isGroupOnly, type GroupOnlyStat } from '../lap/cards/group';

/** The names each kind can be asked for by `try`. */
export const GROUP_TRIES: Partial<Record<GroupOnlyStat['kind'], readonly string[]>> = {
  'group-opening': ['one', 'two', 'huge', 'only', '12', '20'],
  tally: ['2', '3', '5', '12', '20', 'few', 'many', 'huge', 'left'],
  corners: ['2', '3', '5', '8', '12', '15', 'long'],
  'group-roll-call': ['1', '2', '4', '5', 'long', 'quiet'],
  'same-day': ['2', '4', '5', '7', '12', '20'],
  openers: ['quiet', 'same', 'long', 'closed'],
  begun: ['1', '2', '4', '9', 'long', 'quiet'],
  relay: ['3', '12', '26', '52', 'long', 'full', 'quiet'],
  reach: ['near', 'long', 'quiet'],
  'group-milestone': ['10', '1000', '10000', 'long', 'quiet'],
  'group-next': ['1', '2', '5', 'long', 'empty'],
};

/** People to fill a group with: one letter, very long, two with one first name, and twelve in all. `me` is among them. */
export const CROWD: readonly MemberRef[] = [
  'Al Moreau', 'Al Price', 'Bartholomew-James', 'C', 'Dot', 'Ella-Mae', 'Francesca', 'Giorgos', 'Joss', 'Morgan', 'Priya', 'Tomasz',
].map((name) => ({ id: name === 'Morgan' ? 'me' : `crowd-${name}`, name }));

/** The first `n` of them, as a group's members come: in the order of their names, and the reader always one of them. */
export const crowd = (n: number): MemberRef[] => {
  const me = CROWD.find(({ id }) => id === 'me')!;
  const some = CROWD.filter(({ id }) => id !== 'me').slice(0, Math.max(0, n - 1));
  return CROWD.filter((one) => one === me || some.includes(one));
};

/** More than twelve, for a group as large as one can be. */
const many = (n: number): MemberRef[] => Array.from({ length: n }, (_, at) => CROWD[at] ?? { id: `more-${at}`, name: `${CROWD[at - 12].name.split(' ')[0]} V` });

export const LONG_LIST = 'Every one of the pubs Grandad ever told us a story about';
const LONG_THING = 'The Unbearable Lightness of Being, and Other Very Long Titles';

/** The words of a stat, said again for data that has been bent. */
export function resaid<K extends GroupOnlyStat['kind']>(stat: Extract<GroupOnlyStat, { kind: K }>, data: Extract<GroupOnlyStat, { kind: K }>['data'], story: GroupWrapped, more: Partial<Teller> = {}): GroupStat {
  const teller: Teller = { voice: { period: story.period, offset: zoneOffset('UTC') }, groupName: story.group.name, quiet: false, me: 'me', ...more };
  const say = sayGroup[stat.kind] as (data: unknown, teller: Teller) => { headline: string; line: string; spoken: string };
  return { ...stat, ...say(data, teller), data } as GroupStat;
}

export function stressedGroup(stat: GroupStat, how: string | undefined, story: GroupWrapped): GroupStat {
  if (!how || !isGroupOnly(stat)) return stat;
  switch (stat.kind) {
    case 'group-opening': {
      const n = how === 'one' ? 1 : how === 'only' || how === 'two' ? 2 : Number(how) || 6;
      const data = { ...stat.data, members: n, voices: how === 'only' || how === 'one' ? 1 : n, only: how === 'only' || how === 'one' ? { id: 'me', name: 'Morgan' } : null, total: how === 'huge' ? 12480 : how === 'one' ? 1 : how === 'two' ? 3 : 146 };
      if (how !== 'one' && how !== 'two') return resaid(stat, data, story);
      return { ...stat, data, ...sayGroup.openingThin(data, { voice: { period: story.period, offset: zoneOffset('UTC') }, groupName: story.group.name, quiet: how === 'one', me: 'me' }) };
    }
    case 'tally': {
      const people = how === '20' ? many(20) : crowd(Number(how) || 4);
      const of = { few: [1, 2, 1, 1], many: [96, 41, 78, 45], huge: [1204, 640, 1377, 322] }[how] ?? people.map((_, at) => 2 + ((at * 7) % 11));
      const counts = people.map((member, at) => ({ member, count: of[at] }));
      const unnamed = how === 'left' ? 9 : 0;
      return resaid(stat, { counts, unnamed, total: unnamed + counts.reduce((sum, { count }) => sum + count, 0) }, story);
    }
    case 'corners': {
      const people = how === '15' ? many(15) : crowd(Number(how) || 6);
      const titles = ['London pubs', 'Films', 'Lake District peaks', 'Books', 'Countries of the world', 'Places to eat', 'Walks before lunch'];
      return resaid(stat, { corners: people.map((member, at) => ({ member, count: at === 1 ? 128 : 1 + ((at * 7) % 23), of: 200, list: { ...stat.data.corners[0].list, listTitle: how === 'long' ? LONG_LIST : titles[at % titles.length] } })) }, story);
    }
    case 'group-roll-call': {
      const [first] = stat.data.things;
      const people = crowd(how === 'long' ? 12 : 5);
      const all = Array.from({ length: 5 }, (_, at): Credit => ({
        thing: {
          ...first.thing,
          at: first.thing.at + at * 41 * 86400000,
          itemId: `made-up-${at}`,
          title: how === 'long' && at % 2 === 0 ? LONG_THING : ['Catbells', 'The Third Man', 'Bleak House', 'The Harp', 'Latrigg'][at],
          listTitle: how === 'long' ? LONG_LIST : ['Wainwrights', 'Films', 'Books', 'Pubs of London', 'Wainwrights'][at],
          formId: (['fell-skyline', 'end-credits', 'bedside-books', 'beer-mats', 'contour-map'] as const)[at],
        },
        by: at === 3 ? null : people[at],
      }));
      const things = all.slice(0, Number(how) || (how === 'quiet' ? 3 : 5));
      return resaid(stat, { things }, story, { quiet: how === 'quiet' });
    }
    case 'same-day': {
      const n = Math.max(2, Number(how) || 3);
      const people = n > CROWD.length ? many(n) : crowd(n);
      const forms = ['fell-skyline', 'end-credits', 'bedside-books', 'beer-mats', 'world-map', 'the-hob', 'water-vials', 'scarf-rail', 'table-map', 'tape-shelf', 'fridge-pad', 'plain'] as const;
      const things = people.map((by, at): Credit => ({ by, thing: { ...stat.data.things[0].thing, collectionId: `made-up-${at}`, itemId: `made-up-${at}`, title: ['Catbells', 'The Third Man', 'Bleak House', 'The Harp', 'Iceland'][at % 5], formId: forms[at % forms.length] } }));
      return resaid(stat, { ...stat.data, days: n === 2 ? 1 : 14, members: people, things }, story);
    }
    case 'openers': {
      const { first, last } = stat.data;
      if (how === 'same') return resaid(stat, { first, last: { ...last, by: first.by }, open: true }, story);
      if (how === 'long') {
        const [, , long, , , , other] = CROWD;
        return resaid(stat, { first: { thing: { ...first.thing, title: LONG_THING, listTitle: LONG_LIST }, by: long }, last: { thing: { ...last.thing, title: LONG_THING, listTitle: LONG_LIST }, by: other }, open: true }, story);
      }
      return resaid(stat, { first, last, open: how !== 'closed' }, story, { quiet: how === 'quiet' });
    }
    case 'begun': {
      const [one] = stat.data.lists;
      const n = Number(how) || (how === 'long' ? 3 : 2);
      const people = crowd(12);
      const names = ['Films with Rachel', 'London pubs', 'Walks before lunch', 'Books', 'Places to eat', 'Countries', 'UK National Parks', 'Waters of the world', 'Gift ideas'];
      const lists = Array.from({ length: n }, (_, at) => ({ ...one, added: 9 - at, cast: { ...one.cast, collectionId: `made-up-${at}`, listTitle: how === 'long' && at !== 1 ? LONG_LIST : names[at] }, first: { ...one.first, by: at === 3 ? null : people[(at * 5 + 2) % 12] } }));
      return resaid(stat, { lists }, story, { quiet: how === 'quiet' });
    }
    case 'relay': {
      const longest = Number(how) || 8;
      const { fromDay } = stat.data;
      const from = longest > 45 ? fromDay - 10 : fromDay;
      return resaid(stat, { ...stat.data, longest, fromDay: from, toDay: from + longest * 7 - 4, activeWeeks: Math.max(longest, stat.data.activeWeeks), members: how === 'full' ? many(20) : crowd(how === 'long' ? 12 : 3) }, story, { quiet: how === 'quiet' });
    }
    case 'reach': {
      const { a, b } = stat.data;
      if (how === 'near') return resaid(stat, { ...stat.data, km: 0.4, a: { ...a, title: 'The Harp' }, b: { ...b, title: 'The Lamb' } }, story);
      if (how === 'long') return resaid(stat, { ...stat.data, a: { ...a, title: LONG_THING }, b: { ...b, title: 'Llanfairpwllgwyngyll' }, aBy: CROWD[2], bBy: CROWD[9] }, story);
      return resaid(stat, stat.data, story, { quiet: how === 'quiet' });
    }
    case 'group-milestone': {
      const { thing } = stat.data;
      return resaid(stat, { ...stat.data, nth: Number(how) || 25, thing: how === 'long' ? { ...thing, title: LONG_THING } : thing, by: how === 'long' ? CROWD[2] : stat.data.by }, story, { quiet: how === 'quiet' });
    }
    case 'group-next': {
      const [one] = stat.data.next;
      const titles = ['Ye Olde Cheshire Cheese', 'Sca Fell', 'Dune', 'Algeria', 'Middlemarch'];
      const lists = ['London pubs', 'Lake District peaks', 'Films with Rachel', 'Countries', 'Books'];
      const next = Array.from({ length: Number(how) || 5 }, (_, at) => ({ ...one, itemId: `made-up-${at}`, title: how === 'long' ? LONG_THING : titles[at], cast: { ...one.cast, collectionId: `made-up-${at}`, listTitle: how === 'long' ? LONG_LIST : lists[at] }, left: 12 + at }));
      if (how === 'empty') return { ...stat, data: { next: next.slice(0, 3) }, ...sayGroup.nextEmpty({ next: next.slice(0, 3) }, { voice: { period: story.period, offset: zoneOffset('UTC') }, groupName: story.group.name, quiet: true }) };
      return resaid(stat, { ...stat.data, next }, story);
    }
    default:
      return stat;
  }
}
