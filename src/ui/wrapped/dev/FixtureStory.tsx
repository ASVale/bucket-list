/**
 * Development only: the lap of honour played for one of the made-up people,
 * so a story can be watched without a year of one's own. Reached from
 * `/wrapped?who=richYear`; the route only asks for this file in a development
 * build, so the made-up people are not in what ships.
 */
import { useEffect, useMemo } from 'react';

import { wrapped } from '@/core/wrapped';
import { PEOPLE } from '@/core/wrapped/__fixtures__/people';

import { lapCards, LapStory } from '../lap/LapStory';

/** The made-up person with this id, or the rich year. */
export const personOf = (id: string | undefined) => PEOPLE.find((person) => person.id === id) ?? PEOPLE[3]!;

export default function FixtureStory({ who, name, start, onLeave }: { who: string; name?: string; start?: number; onLeave(): void }) {
  const story = useMemo(() => wrapped(personOf(who).input), [who]);
  // The cards' names, for `scripts/wrapped/measureTap.mjs` to label its times with.
  useEffect(() => {
    (globalThis as { __lapCards?: string[] }).__lapCards = lapCards(story).map((card) => (card.what === 'stat' ? card.stat.kind : card.what));
  }, [story]);
  return <LapStory wrapped={story} name={name} start={start} onLeave={onLeave} />;
}
