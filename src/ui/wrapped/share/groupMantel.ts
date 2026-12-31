/**
 * A group's year on the mantelpiece, as plain data: the same picture as one
 * person's (`mantelModel.ts`, painted by `mantel.ts`), made from the group's
 * `GroupSummary` and from nothing else.
 *
 * That summary holds counts, list titles and the group's own name, and says
 * nothing of who ticked what. But a title or a group's name is whatever was
 * typed, and may have a member in it ("Films with Rachel"): one that has is left
 * off the sign, so that the picture can leave the group and name nobody in it.
 * It is said as the group would say it to somebody else: "we", never "you".
 */
import { MIN, num, type GroupWrapped } from '@/core/wrapped';

import { SHELF_HOLDS, stand, type MantelModel, type Piece, type Sign } from './mantelModel';

const mugs = (members: number): Piece => ({
  kind: 'mugs',
  members,
  plate: { style: 'figure', top: num(members), bottom: 'of us' },
  spoken: `${num(members)} mugs, one for each member`,
});

const wordsOf = (text: string) => text.normalize('NFKC').toLocaleLowerCase('en-GB').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** Whether something typed has a member's name in it, as a whole word: "Rachel's films" has, "Alphabet" has no Al. */
export function namesAnyone(text: string, members: readonly { name: string }[]): boolean {
  const said = new Set(wordsOf(text));
  return members.some(({ name }) => wordsOf(name).some((word) => said.has(word)));
}

/** The mantelpiece for a group's year. Null for an empty one: there is no picture of nothing. */
export function groupMantelOf({ summary, period, members: people }: Pick<GroupWrapped, 'summary' | 'period' | 'members'>): MantelModel | null {
  const { label, total, lists, empty, members, topLists, type, busiestMonth, longestStreak, furthestKm } = summary;
  if (empty || total < 1) return null;

  const pieces: Piece[] = [stand.tally(total)];
  if (members >= 2) pieces.push(mugs(members));
  if (lists >= 2) pieces.push(stand.spines(lists));
  const more: Piece[] = [];
  if (longestStreak >= MIN.streakWeeks) more.push(stand.run(longestStreak));
  if (furthestKm !== null && furthestKm >= 1) more.push(stand.apart(furthestKm));
  if (busiestMonth) more.push(stand.month(busiestMonth.month, busiestMonth.count));
  pieces.push(...more.slice(0, SHELF_HOLDS - pieces.length));

  // Two lists level at the top are neither of them what most was done on.
  const [first, second] = topLists;
  const ahead = first && first.count > (second?.count ?? 0) && lists >= 2 && !namesAnyone(first.cast.listTitle, people) ? first.cast.listTitle : null;
  const plain = type ? `In ${label}, going by the mix of our lists` : 'everything we did, taking a bow';
  const under = ahead ? `${type ? `In ${label}, most` : 'most'} of all on ${ahead}` : plain;
  const spare = { over: 'The lap of honour', under: plain };
  const over = namesAnyone(summary.name, people) ? spare.over : summary.name;
  const sign: Sign = type
    ? { kind: 'type', over, name: type, under, spare }
    : { kind: 'year', over, big: period.year === undefined ? label : String(period.year), under, spare };

  const spoken = [
    `A picture of a group’s ${label}, as a mantelpiece.`,
    `A framed sign on the wall reads: ${over}, ${sign.kind === 'type' ? sign.name : sign.big}, ${sign.under}.`,
    `On the shelf, each over its own brass plate: ${pieces.map((piece) => piece.spoken).join('; ')}.`,
    `Underneath it says Bucket List, ${label}. It does not say who ticked what.`,
  ].join(' ');
  return { label, sign, pieces, credit: `Bucket List · ${label}`, spoken };
}
