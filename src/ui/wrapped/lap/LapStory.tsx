/**
 * The lap of honour: a year in, the story out.
 *
 * A full year is the cover, the stats the engine chose (twelve at most) and
 * the finale. A thin year (one to five things) is the same with the engine's
 * short story. A year with nothing in it is one card pointing at what waits
 * on the person's lists, with no cover and no finale to save.
 *
 * The sample year is a full one with `sample` given: a mark over every card,
 * words on the cover that say it is made up, and a finale with nothing to
 * save or send. What is read aloud of its cards says so in the data.
 *
 * Nothing here knows how a card is drawn: `cards/index.ts` says which card
 * tells which stat.
 */
import { memo, useCallback, useMemo } from 'react';
import { View } from 'react-native';

import type { Stat, Wrapped } from '@/core/wrapped';

import { asSample, mantelOf } from '../share/mantelModel';
import { Story, type CardPlace, type StoryCard } from '../Story';
import { cardFor } from './cards';
import { Cover, COVER_INK } from './Cover';
import { Mantel, MANTEL_INK, MANTEL_WALL, type MantelSample } from './Mantel';
import { Marks } from './Marks';
import { SAMPLE_MARK } from './Sample';

export type LapCard = StoryCard & ({ what: 'cover' | 'bare' | 'finale' } | { what: 'stat'; stat: Stat });

/** What is behind the cards as one is pulled away: the dark of the wall the sign hangs on. */
export const BACKDROP = '#16241F';

const FINALE_WALL = { flex: 1, backgroundColor: MANTEL_WALL };

/** What goes on the sign in large. */
export const signOf = ({ period }: Wrapped) => (period.year === undefined ? 'A year' : String(period.year));

/** What the cover of a sample says it is. */
export const SAMPLE_WORDS = 'This year of his is made up.';

/** The cards of a year, in order. `sample` is whose year it is, when the year is made up. */
export function lapCards(wrapped: Wrapped, sample?: string): LapCard[] {
  const stats = wrapped.story
    .map((stat): LapCard => ({ what: 'stat', id: stat.id, spoken: stat.spoken, stat, ink: cardFor(stat.kind).ink, foot: cardFor(stat.kind).foot }));
  if (wrapped.tier === 'empty') {
    // One card pointing at their lists; or, with no lists either, the bare wall.
    return stats.length > 0
      ? stats.slice(0, 1)
      : [{ what: 'bare', id: 'bare', spoken: `${wrapped.period.label}: nothing written down yet. Tick something on one of your lists and it will be here.`, ink: COVER_INK, foot: 'dark' }];
  }
  return [
    { what: 'cover', id: 'cover', spoken: sample ? `Sample. The lap of honour, ${wrapped.period.label}. ${sample}’s year, taking a bow. ${SAMPLE_WORDS}` : `The lap of honour, ${wrapped.period.label}. Everything you did, taking a bow.`, seconds: 0, ink: COVER_INK, foot: 'dark' },
    ...stats,
    { what: 'finale', id: 'finale', spoken: wrapped.summary.lines.filter(Boolean).join(' '), seconds: 0, ink: MANTEL_INK, foot: 'dark' },
  ];
}

export interface LapStoryProps {
  wrapped: Wrapped;
  /** The person's first name, when it is known: it goes on the cover's luggage label. */
  name?: string;
  /** The year is made up. The same object for as long as the story is up. */
  sample?: MantelSample;
  onLeave(): void;
  /** The card to open at. The first unless said. */
  start?: number;
}

export function LapStory({ wrapped, name, sample, onLeave, start }: LapStoryProps) {
  const whose = sample?.name;
  const cards = useMemo(() => lapCards(wrapped, whose), [wrapped, whose]);
  const render = useCallback((card: LapCard, place: CardPlace) => <LapSlot card={card} place={place} wrapped={wrapped} name={name} sample={whose} />, [wrapped, name, whose]);
  const mantel = useMemo(() => {
    const model = mantelOf(wrapped, name);
    return model && whose ? asSample(model, whose) : model;
  }, [wrapped, name, whose]);
  // The mantelpiece and its picture: made with its neighbours like any card, and starts its picture only once it is on show.
  const over = useCallback((card: LapCard, place: CardPlace) => (card.what === 'finale' ? <Mantel model={mantel} place={place} sample={sample} /> : null), [mantel, sample]);
  return <Story cards={cards} render={render} renderOver={over} Marks={Marks} hung={sample ? SAMPLE_MARK : undefined} onLeave={onLeave} start={start} backdrop={BACKDROP} />;
}

interface SlotProps {
  card: LapCard;
  place: CardPlace;
  wrapped: Wrapped;
  name?: string;
  sample?: string;
}

/**
 * One card of the story. The stage hands every card a new `place` whenever
 * anything about the story changes; this only lets a card draw again when
 * something about its own place has.
 */
export const LapSlot = memo(
  function LapSlot({ card, place, wrapped, name, sample }: SlotProps) {
    if (card.what === 'stat') {
      const Drawn = cardFor(card.stat.kind).Card;
      return <Drawn stat={card.stat} place={place} wrapped={wrapped} />;
    }
    // The finale has buttons of its own, so it is drawn over the stage (`over`, below): on it there is only its wall.
    if (card.what === 'finale') return <View style={FINALE_WALL} />;
    const bare = card.what === 'bare';
    return (
      <Cover
        place={place}
        label={signOf(wrapped)}
        line={bare ? 'nothing on the shelf, yet' : sample ? `${sample}’s year, taking a bow` : 'everything you did, taking a bow'}
        tag={bare ? 'room for the first' : sample ? 'yours next' : name ? `kept by ${name}` : 'all yours'}
        name={sample ? SAMPLE_WORDS : undefined}
        spoken={card.spoken}
        bare={bare}
      />
    );
  },
  (was, now) => was.card === now.card && was.wrapped === now.wrapped && was.name === now.name && was.sample === now.sample && samePlace(was.place, now.place),
);

export function samePlace(a: CardPlace, b: CardPlace): boolean {
  return (
    a.index === b.index &&
    a.active === b.active &&
    a.width === b.width &&
    a.height === b.height &&
    a.reduced === b.reduced &&
    a.held === b.held &&
    a.buttons === b.buttons &&
    a.insets.top === b.insets.top &&
    a.insets.bottom === b.insets.bottom &&
    a.insets.left === b.insets.left &&
    a.insets.right === b.insets.right
  );
}
