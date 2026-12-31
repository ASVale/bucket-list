/**
 * Which card tells which of the stats only a group's story has.
 *
 * Made the way `../index.ts` is: `GROUP_CARDS` is typed over every such kind,
 * so one without a card does not compile. To add a card: write `<Kind>.tsx`
 * here and add it to `GROUP_CARDS`.
 *
 * The other eighteen kinds a group's story can tell (`SharedKind`) are drawn
 * by one person's cards: `GroupStory.tsx` looks those up in `../index.ts`.
 */
import type { ComponentType } from 'react';

import type { GroupOnlyKind, GroupStat, GroupStatOf } from '@/core/wrapped';

import type { Foot } from '../../../Story';
import type { GroupCardProps } from '../../Card';
import { Corners, CORNERS_INK } from './Corners';
import { GroupOpening, GROUP_OPENING_INK } from './GroupOpening';
import { GroupRollCall, GROUP_ROLL_CALL_INK } from './GroupRollCall';
import { SameDay, SAME_DAY_INK } from './SameDay';
import { Tally, TALLY_INK } from './Tally';
import { Openers, OPENERS_INK } from './Openers';
import { Begun, BEGUN_INK } from './Begun';
import { Relay, RELAY_INK } from './Relay';
import { GroupMilestone, GROUP_MILESTONE_INK } from './GroupMilestone';
import { Reach, REACH_INK } from './Reach';
import { GroupNext, GROUP_NEXT_INK } from './GroupNext';

export interface GroupCardEntry<K extends GroupOnlyKind> {
  Card: ComponentType<GroupCardProps<K>>;
  /** The colour of the marks and the cross over this card's wall: `ink.onDark` or `ink.onLight`. */
  ink: string;
  /** What is behind Back and Next at the foot of the card, on every size of screen: often not what is behind the cross. */
  foot: Foot;
}

/** The card for each kind. */
export const GROUP_CARDS: { [K in GroupOnlyKind]: GroupCardEntry<K> } = {
  'group-opening': { Card: GroupOpening, ink: GROUP_OPENING_INK, foot: 'dark' },
  'group-roll-call': { Card: GroupRollCall, ink: GROUP_ROLL_CALL_INK, foot: 'dark' },
  tally: { Card: Tally, ink: TALLY_INK, foot: 'light' },
  corners: { Card: Corners, ink: CORNERS_INK, foot: 'light' },
  'same-day': { Card: SameDay, ink: SAME_DAY_INK, foot: 'dark' },
  openers: { Card: Openers, ink: OPENERS_INK, foot: 'dark' },
  begun: { Card: Begun, ink: BEGUN_INK, foot: 'light' },
  relay: { Card: Relay, ink: RELAY_INK, foot: 'dark' },
  'group-milestone': { Card: GroupMilestone, ink: GROUP_MILESTONE_INK, foot: 'light' },
  reach: { Card: Reach, ink: REACH_INK, foot: 'dark' },
  'group-next': { Card: GroupNext, ink: GROUP_NEXT_INK, foot: 'dark' },
};

/** A stat only a group has, told apart from the ones drawn by one person's cards. */
export type GroupOnlyStat = { [K in GroupOnlyKind]: GroupStatOf<K> }[GroupOnlyKind];
export const isGroupOnly = (stat: GroupStat): stat is GroupOnlyStat => stat.kind in GROUP_CARDS;

/** The card for a kind. */
export function groupCardFor(kind: GroupOnlyKind): GroupCardEntry<GroupOnlyKind> {
  // One cast, here, for the reason `cardFor` has one: a stat always goes to the card of its own kind.
  return GROUP_CARDS[kind] as unknown as GroupCardEntry<GroupOnlyKind>;
}
