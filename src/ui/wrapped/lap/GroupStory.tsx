/**
 * The lap of honour for a group: the year on the lists it keeps together, in,
 * the story out. It is made as `LapStory` is, and on the same stage.
 *
 * Its stats are of two sorts. Eighteen kinds are as true of a group's lists as
 * of one person's, and are told by that person's cards (`cards/index.ts`); the
 * rest only a group has, and theirs are in `cards/group`.
 */
import { memo, useCallback, useMemo } from 'react';
import { View } from 'react-native';

import type { GroupStat, GroupWrapped } from '@/core/wrapped';
import { inWords } from '@/core/wrapped/words';

import { groupMantelOf } from '../share/groupMantel';
import { Story, type CardPlace, type StoryCard } from '../Story';
import { cardFor } from './cards';
import { groupCardFor, isGroupOnly } from './cards/group';
import { Cover, COVER_INK } from './Cover';
import { BACKDROP, samePlace } from './LapStory';
import { Mantel, MANTEL_INK, MANTEL_WALL } from './Mantel';
import { Marks } from './Marks';

export type GroupLapCard = StoryCard & ({ what: 'cover' | 'bare' | 'finale' } | { what: 'stat'; stat: GroupStat });

const FINALE_WALL = { flex: 1, backgroundColor: MANTEL_WALL };

/** The card that tells a stat, whichever of the two registries it is in. */
const entryFor = (stat: GroupStat) => (isGroupOnly(stat) ? groupCardFor(stat.kind) : cardFor(stat.kind));

/** What is written on the cover's luggage label: how many have joined, and nobody's name. */
export const keptBy = (members: number) => (members === 1 ? 'just you, so far' : members === 2 ? 'kept by you two' : `kept by ${inWords(members)} of you`);

/** The cards of a group's year, in order. */
export function groupCards(story: GroupWrapped): GroupLapCard[] {
  const stats = story.story
    .map((stat): GroupLapCard => ({ what: 'stat', id: stat.id, spoken: stat.spoken, stat, ink: entryFor(stat).ink, foot: entryFor(stat).foot }));
  const { group, period, tier, summary } = story;
  if (tier === 'empty') {
    // One card pointing at the lists they share; or, with nothing waiting on any, the bare wall.
    return stats.length > 0
      ? stats.slice(0, 1)
      : [{ what: 'bare', id: 'bare', spoken: `${group.name}, ${period.label}: nothing ticked yet. Tick something on a list you share and it will be here.`, ink: COVER_INK, foot: 'dark' }];
  }
  return [
    { what: 'cover', id: 'cover', spoken: `The lap of honour. ${group.name}, ${period.label}. Everything ticked off, taking a bow.`, seconds: 0, ink: COVER_INK, foot: 'dark' },
    ...stats,
    { what: 'finale', id: 'finale', spoken: summary.lines.filter(Boolean).join(' '), seconds: 0, ink: MANTEL_INK, foot: 'dark' },
  ];
}

export interface GroupStoryProps {
  story: GroupWrapped;
  onLeave(): void;
  /** The card to open at. The first unless said. */
  start?: number;
}

export function GroupStory({ story, onLeave, start }: GroupStoryProps) {
  const cards = useMemo(() => groupCards(story), [story]);
  const mantel = useMemo(() => groupMantelOf(story), [story]);
  const render = useCallback((card: GroupLapCard, place: CardPlace) => <GroupSlot card={card} place={place} story={story} />, [story]);
  const over = useCallback((card: GroupLapCard, place: CardPlace) => (card.what === 'finale' ? <Mantel model={mantel} group place={place} /> : null), [mantel]);
  return <Story cards={cards} render={render} renderOver={over} Marks={Marks} onLeave={onLeave} start={start} backdrop={BACKDROP} />;
}

/** One card of a group's story, drawn again only when something about its own place has changed. */
export const GroupSlot = memo(
  function GroupSlot({ card, place, story }: { card: GroupLapCard; place: CardPlace; story: GroupWrapped }) {
    if (card.what === 'stat') return <GroupStatCard stat={card.stat} place={place} story={story} />;
    if (card.what === 'finale') return <View style={FINALE_WALL} />;
    const bare = card.what === 'bare';
    const { period, group, members } = story;
    return (
      <Cover
        place={place}
        label={period.year === undefined ? 'A year' : String(period.year)}
        line={bare ? 'nothing on the shelf, yet' : 'everything ticked off, taking a bow'}
        name={group.name}
        tag={bare ? 'room for the first' : keptBy(members.length)}
        spoken={card.spoken}
        bare={bare}
      />
    );
  },
  (was, now) => was.card === now.card && was.story === now.story && samePlace(was.place, now.place),
);

/** A stat on its card: one of the group's own, or one of the cards one person's story has. */
export function GroupStatCard({ stat, place, story }: { stat: GroupStat; place: CardPlace; story: GroupWrapped }) {
  if (isGroupOnly(stat)) {
    const Drawn = groupCardFor(stat.kind).Card;
    return <Drawn stat={stat} place={place} story={story} />;
  }
  const Drawn = cardFor(stat.kind).Card;
  return <Drawn stat={stat} place={place} wrapped={story} />;
}
