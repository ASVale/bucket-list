/**
 * Everything in a group's short year: the same room in the gallery as one
 * person's (`../RollCall.tsx` draws it), with whoever ticked each thing on its
 * label.
 *
 * Who is named is the engine's to say. Its line gives a name only where one is
 * to be given (two members or more ticked something, and whoever it was has
 * not left), so the label is lettered from that line and never from the data:
 * where the line names nobody, neither does the wall.
 */
import { useMemo } from 'react';

import type { GroupStatOf } from '@/core/wrapped';

import { ink } from '../../tokens';
import { useStage, type GroupCardProps } from '../../Card';
import { useArrive } from '../../motion';
import { daysOf, Gallery, galleryArrival, type Hung } from '../RollCall';

export const GROUP_ROLL_CALL_INK = ink.onDark;

/** The day, and the name after it if the line has one: "16 May, Priya". A day has no comma in it; a name may. */
export function labelsOf({ line, data }: Pick<GroupStatOf<'group-roll-call'>, 'line' | 'data'>): Hung[] {
  const things = data.things.map(({ thing }) => thing);
  const said = daysOf(line, things);
  return things.map((thing, at) => {
    const cut = said[at].indexOf(', ');
    return cut < 0 ? { thing, day: said[at] } : { thing, day: said[at].slice(0, cut), by: said[at].slice(cut + 2) };
  });
}

export function GroupRollCall({ stat, place }: GroupCardProps<'group-roll-call'>) {
  const stage = useStage(place);
  const clock = useArrive(place, galleryArrival(stat.data.things.length));
  const hung = useMemo(() => labelsOf(stat).slice(0, 5), [stat]);
  return <Gallery stage={stage} clock={clock} hung={hung} headline={stat.headline} spoken={stat.spoken} />;
}
