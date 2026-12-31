/**
 * Every word a group's Wrapped says that one person's does not, in one place so
 * that it can be read through.
 *
 * British English, sentence case, no emoji. This is said to friends about
 * friends, so nobody is shown up: nothing here says who did least, or that
 * anyone did nothing. Whoever is reading is "you"; everybody else goes by the
 * name the story gives them. The lines to share name nobody at all.
 */
import {
  InWords, capital, count, countWords, dayText, inWords, kmText, listed, monthName, num, someOf, when,
  type Said, type Voice,
} from '../words';

import type { Credit, GroupOnlyKind, GroupStatData, GroupSummary, MemberRef } from './types';

/** What the wording needs to know about who is being told. */
export interface Teller {
  voice: Voice;
  groupName: string;
  /** Whoever is reading, if they are a member. */
  me?: string;
  /**
   * Fewer than two members ticked anything. Nobody is named then, apart from
   * one line of thanks at the opening: a story that named one person on every
   * card would be a story about everybody else.
   */
  quiet: boolean;
}

const who = (member: MemberRef, { me }: Teller) => (member.id === me ? 'you' : member.name);
const Who = (member: MemberRef, teller: Teller) => capital(who(member, teller));
/** "Joss, Priya and you": the reader last, as it is said aloud. */
const names = (members: readonly MemberRef[], teller: Teller) =>
  listed([...members.filter(({ id }) => id !== teller.me), ...members.filter(({ id }) => id === teller.me)].map((one) => who(one, teller)));
/** Who to name for a thing, if anybody is to be named at all. */
const maker = ({ by }: Credit, teller: Teller) => (by && !teller.quiet ? by : null);

const stretch = ({ period }: Voice) => (period.year === undefined ? 'the twelve months' : 'the year');
const theStretchBefore = ({ period }: Voice) => (period.year === undefined ? 'The twelve months before' : 'The year before');
const ofYou = (n: number, all: number) => (n === all ? (n === 2 ? 'both of you' : `all ${inWords(n)} of you`) : `${inWords(n)} of you`);

type Say<K extends GroupOnlyKind> = (data: GroupStatData[K], teller: Teller) => Said;

export const sayGroup: { [K in GroupOnlyKind]: Say<K> } & {
  /** The opening of a short year. */
  openingThin: Say<'group-opening'>;
  nextEmpty: Say<'group-next'>;
} = {
  'group-opening'({ total, lists, members, voices, activeWeeks, before, only }, teller) {
    const { voice, groupName } = teller;
    const where = lists === 1 ? 'All on one list' : `Across ${countWords(lists, 'list')}`;
    const weeks = `with something in ${countWords(activeWeeks, 'week')} of it`;
    // Said only when it is all of them: "three of the four of you" would point at the fourth.
    const all = voices >= 2 && voices === members ? ` ${capital(ofYou(voices, members))} ticked something.` : '';
    const thanks = only ? (members === 1 ? ' A group of one, so far.' : ` ${Who(only, teller)} kept the lists going.`) : '';
    const compare = before === null ? '' : ` ${theStretchBefore(voice)} had ${num(before)}.`;
    const line = `${where}, ${weeks}.${all}${thanks}${compare}`;
    return {
      headline: voices >= 2 ? `${num(total)} things between you in ${voice.period.label}` : `${num(total)} things in ${voice.period.label}`,
      line,
      spoken: `In ${voice.period.label}, ${count(total, 'thing')} were ticked off on the lists of ${groupName}. ${line}`,
    };
  },
  openingThin({ total, lists, voices }, { voice, groupName }) {
    const things = total === 1 ? 'One thing' : `${InWords(total)} things`;
    const headline = voices >= 2 ? `${things} between you` : `${things} on the lists you share`;
    const line = voice.period.closed ? 'A short story, and a true one.' : 'A short story so far, and a true one.';
    return {
      headline,
      line,
      spoken: `In ${voice.period.label}, ${countWords(total, 'thing')} ${total === 1 ? 'was' : 'were'} ticked off on the lists of ${groupName}${lists > 1 ? `, on ${countWords(lists, 'list')}` : ''}. ${line}`,
    };
  },
  'group-roll-call'({ things }, teller) {
    const by = (one: Credit) => {
      const member = maker(one, teller);
      return member ? `, ${who(member, teller)}` : '';
    };
    return {
      headline: things.length === 1 ? 'Here it is' : 'All of it, in order',
      line: `${things.map((one) => `${one.thing.title}, ${when(one.thing.at, teller.voice)}${by(one)}`).join('. ')}.`,
      spoken: things.map((one) => `${one.thing.title}, on ${one.thing.listTitle}, ${when(one.thing.at, teller.voice)}${by(one)}.`).join(' '),
    };
  },
  tally({ counts, unnamed, total }, teller) {
    const others = counts.filter(({ member }) => member.id !== teller.me);
    const mine = counts.filter(({ member }) => member.id === teller.me);
    const each = listed([...others, ...mine].map(({ member, count: n }) => `${who(member, teller)} ${num(n)}`));
    const gone = unnamed > 0 ? ` ${InWords(unnamed)} more by somebody who has since left.` : '';
    const line = `${capital(each)}.${gone}`;
    const headline = `${num(total)} ticked between you`;
    return { headline, line, spoken: `${headline}. In the order of your names: ${line}` };
  },
  'same-day'({ days, day, members, things }, teller) {
    const on = dayText(day, teller.voice);
    const headline = `${capital(inWords(members.length))} of you on ${on}`;
    const more = days > 1 ? ` It happened on ${countWords(days, 'day')} in all.` : '';
    const line = `${capital(names(members, teller))} each ticked something that day: ${someOf(things.map(({ thing }) => thing.title), 4)}.${more}`;
    return { headline, line, spoken: `On ${on}, ${line}` };
  },
  corners({ corners: byName }, teller) {
    const corners = [...byName.filter(({ member }) => member.id !== teller.me), ...byName.filter(({ member }) => member.id === teller.me)];
    const each = corners.map(({ member, list, count: n }) => `${Who(member, teller)}: ${list.listTitle}, ${num(n)}`);
    const said = corners.map(({ member, list, count: n }) => `${Who(member, teller)} ticked most on ${list.listTitle}, with ${num(n)}.`);
    const rest = each.length > 4 ? ` And ${countWords(each.length - 4, 'other')}.` : '';
    return { headline: 'Each to their own list', line: `${each.slice(0, 4).join('. ')}.${rest}`, spoken: `Each to their own list. ${said.join(' ')}` };
  },
  openers({ first, last, open }, teller) {
    const { voice } = teller;
    const [a, b] = [maker(first, teller), maker(last, teller)];
    const line = `First, ${first.thing.title} on ${when(first.thing.at, voice)}. ${open ? 'Latest' : 'Last'}, ${last.thing.title} on ${when(last.thing.at, voice)}.`;
    let headline = open ? 'From the first to the latest' : 'How it began and how it ended';
    if (a && b && a.id === b.id) {
      headline = `${Who(a, teller)} opened ${stretch(voice)} and ${open ? 'ticked the latest' : 'closed it'}`;
    } else if (a && b) {
      headline = `${Who(a, teller)} opened ${stretch(voice)}, ${who(b, teller)} ${open ? 'ticked the latest' : 'closed it'}`;
    }
    return { headline, line, spoken: `${headline}. ${line}` };
  },
  begun({ lists }, teller) {
    const [one] = lists;
    const starter = maker(one.first, teller);
    if (lists.length === 1) {
      const headline = starter ? `${Who(starter, teller)} got ${one.cast.listTitle} going` : `${one.cast.listTitle} was new`;
      const line = `First on it: ${one.first.thing.title}, on ${when(one.first.thing.at, teller.voice)}.`;
      return { headline, line, spoken: `${headline}. ${line}` };
    }
    const each = lists.map(({ cast, first }) => {
      const member = maker(first, teller);
      return member ? `${cast.listTitle}, begun by ${who(member, teller)}` : cast.listTitle;
    });
    const headline = teller.quiet ? `${InWords(lists.length)} lists begun` : `${InWords(lists.length)} lists begun between you`;
    return { headline, line: `${each.slice(0, 3).join('. ')}.${each.length > 3 ? ` And ${countWords(each.length - 3, 'other')}.` : ''}`, spoken: `${headline}. ${each.join('. ')}.` };
  },
  relay({ longest, activeWeeks, fromDay, toDay, members }, teller) {
    const { voice } = teller;
    const shared = members.length >= 2 && !teller.quiet;
    const run = `From ${dayText(fromDay, voice)} to ${dayText(toDay, voice)} no week went by without ${shared ? 'one of you ticking something' : 'something'}.`;
    const kept = shared ? ` ${capital(names(members, teller))} kept it going.` : '';
    const line = `${run}${kept} ${InWords(activeWeeks)} weeks had something in them.`;
    return { headline: `${InWords(longest)} weeks running`, line, spoken: `The longest run was ${countWords(longest, 'week')} one after another. ${line}` };
  },
  reach({ a, b, km, north, south, spanKm, aBy, bBy }, teller) {
    const named = !teller.quiet && aBy && bBy && aBy.id !== bBy.id;
    const line = named
      ? `${Who(aBy, teller)} ticked ${a.title}, ${who(bBy, teller)} ticked ${b.title}: that far apart, as the crow flies.`
      : `Between ${a.title} and ${b.title}, as the crow flies.`;
    const reach =
      north.itemId === south.itemId && north.collectionId === south.collectionId
        ? ''
        : ` Furthest north was ${north.title}, furthest south ${south.title}: ${kmText(spanKm)} from top to bottom.`;
    return { headline: `${kmText(km)} apart`, line, spoken: `The two things furthest apart were ${kmText(km)} from each other. ${line}${reach}` };
  },
  'group-milestone'({ nth, thing, by }, teller) {
    const ticked = by && !teller.quiet ? `ticked by ${who(by, teller)} ` : '';
    const line = `It was ${thing.title}, ${ticked}on ${when(thing.at, teller.voice)}.`;
    return { headline: `The group’s ${num(nth)}th thing`, line, spoken: `The ${num(nth)}th thing ever ticked on the lists you share. ${line}` };
  },
  'group-next'({ next, year }) {
    const each = next.map(({ title, cast }) => `${title} on ${cast.listTitle}`);
    const headline = year === undefined ? 'Still to do between you' : `Left for ${year}`;
    const line = `Nobody has ticked these yet: ${someOf(each, 3)}.`;
    return { headline, line, spoken: `${headline}. Nobody has ticked these yet: ${listed(each)}.` };
  },
  nextEmpty({ next }) {
    const each = next.map(({ title, cast }) => `${title} on ${cast.listTitle}`);
    return { headline: 'Waiting on the lists you share', line: `${someOf(each, 3)}.`, spoken: `Waiting on the lists you share: ${listed(each)}.` };
  },
};

/** The group's year as plain writing, for sharing as text. Counts and list titles: nobody's name. */
export function groupSummaryLines(summary: Omit<GroupSummary, 'lines'>): string[] {
  const { name, label, total, lists, empty, voices, topLists, type, busiestMonth, longestStreak, furthestKm } = summary;
  const end = 'Kept in Bucket List.';
  if (empty) return [`${name}, ${label}: nothing ticked yet.`, '', end];
  const between = voices >= 2 ? ` between ${inWords(voices)} of us` : '';
  const lines = [`${name}, ${label}: ${count(total, 'thing')} done${between}${lists > 1 ? ` across ${count(lists, 'list')}` : ''}.`];
  if (topLists.length > 0) lines.push(`Most on: ${topLists.map(({ cast, count: n }) => `${cast.listTitle} (${num(n)})`).join(', ')}.`);
  if (busiestMonth) lines.push(`Busiest month: ${monthName(busiestMonth.month)}.`);
  if (longestStreak >= 2) lines.push(`Longest run: ${count(longestStreak, 'week')}.`);
  if (furthestKm !== null) lines.push(`Furthest apart: ${kmText(furthestKm)}.`);
  if (type) lines.push(`Type: ${type}.`);
  return [...lines, '', end];
}
