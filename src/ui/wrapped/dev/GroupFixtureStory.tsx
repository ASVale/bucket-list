/**
 * Development only: the lap of honour played for one of the made-up groups, as
 * `FixtureStory` plays a made-up person's. Reached from
 * `/group/x/wrapped?who=richGroup`; the route only asks for this file in a
 * development build.
 */
import { useEffect, useMemo } from 'react';

import { groupWrapped } from '@/core/wrapped';

import { groupCards, GroupStory } from '../lap/GroupStory';
import { groupOf } from './GroupProof';

export default function GroupFixtureStory({ who, start, onLeave }: { who: string; start?: number; onLeave(): void }) {
  const story = useMemo(() => groupWrapped(groupOf(who).input), [who]);
  // The cards' names, for `scripts/wrapped/measureTap.mjs` to label its times with.
  useEffect(() => {
    (globalThis as { __lapCards?: string[] }).__lapCards = groupCards(story).map((card) => (card.what === 'stat' ? card.stat.kind : card.what));
  }, [story]);
  return <GroupStory story={story} start={start} onLeave={onLeave} />;
}
