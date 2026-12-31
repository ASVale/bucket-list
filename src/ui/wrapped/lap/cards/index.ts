/**
 * Which card tells which stat.
 *
 * `CARDS` is typed over every `StatKind`, so a kind without a card does not
 * compile. To add one: write `cards/<Kind>.tsx` and add it to `CARDS`.
 */
import type { ComponentType } from 'react';

import type { StatKind } from '@/core/wrapped';

import type { CardProps } from '../Card';
import { Best, BEST_INK } from './Best';
import { Comeback, COMEBACK_INK } from './Comeback';
import { Continents, CONTINENTS_INK } from './Continents';
import { Cuisines, CUISINES_INK } from './Cuisines';
import { Divisions, DIVISIONS_INK } from './Divisions';
import { Finished, FINISHED_INK } from './Finished';
import { FirstLast, FIRST_LAST_INK } from './FirstLast';
import { FullestDay, FULLEST_DAY_INK } from './FullestDay';
import { FurthestApart, FURTHEST_APART_INK } from './FurthestApart';
import { Milestone, MILESTONE_INK } from './Milestone';
import { Months, MONTHS_INK } from './Months';
import { NewLists, NEW_LISTS_INK } from './NewLists';
import { Next, NEXT_INK } from './Next';
import { Notes, NOTES_INK } from './Notes';
import { Opening, OPENING_INK } from './Opening';
import { OwnWords, OWN_WORDS_INK } from './OwnWords';
import { Pace, PACE_INK } from './Pace';
import { Pages, PAGES_INK } from './Pages';
import { Pictures, PICTURES_INK } from './Pictures';
import { Records, RECORDS_INK } from './Records';
import { Revisited, REVISITED_INK } from './Revisited';
import { RollCall, ROLL_CALL_INK } from './RollCall';
import { Scores, SCORES_INK } from './Scores';
import { ScreenTime, SCREEN_TIME_INK } from './ScreenTime';
import { Seasons, SEASONS_INK } from './Seasons';
import { Streak, STREAK_INK } from './Streak';
import { Summits, SUMMITS_INK } from './Summits';
import { TimeOfDay, TIME_OF_DAY_INK } from './TimeOfDay';
import { Together, TOGETHER_INK } from './Together';
import { TopList, TOP_LIST_INK } from './TopList';
import { Type, TYPE_INK } from './Type';
import { Unlocks, UNLOCKS_INK } from './Unlocks';
import { WaterShare, WATER_SHARE_INK } from './WaterShare';
import { Weekday, WEEKDAY_INK } from './Weekday';
import { YearSpan, YEAR_SPAN_INK } from './YearSpan';

export interface CardEntry<K extends StatKind> {
  Card: ComponentType<CardProps<K>>;
  /** The colour of the marks and the cross over this card's wall: `ink.onDark` or `ink.onLight`. */
  ink: string;
}

/** The card for each kind. */
export const CARDS: { [K in StatKind]: CardEntry<K> } = {
  opening: { Card: Opening, ink: OPENING_INK },
  months: { Card: Months, ink: MONTHS_INK },
  weekday: { Card: Weekday, ink: WEEKDAY_INK },
  streak: { Card: Streak, ink: STREAK_INK },
  type: { Card: Type, ink: TYPE_INK },
  'top-list': { Card: TopList, ink: TOP_LIST_INK },
  'time-of-day': { Card: TimeOfDay, ink: TIME_OF_DAY_INK },
  revisited: { Card: Revisited, ink: REVISITED_INK },
  'new-lists': { Card: NewLists, ink: NEW_LISTS_INK },
  seasons: { Card: Seasons, ink: SEASONS_INK },
  'fullest-day': { Card: FullestDay, ink: FULLEST_DAY_INK },
  comeback: { Card: Comeback, ink: COMEBACK_INK },
  scores: { Card: Scores, ink: SCORES_INK },
  finished: { Card: Finished, ink: FINISHED_INK },
  'first-last': { Card: FirstLast, ink: FIRST_LAST_INK },
  notes: { Card: Notes, ink: NOTES_INK },
  milestone: { Card: Milestone, ink: MILESTONE_INK },
  best: { Card: Best, ink: BEST_INK },
  'own-words': { Card: OwnWords, ink: OWN_WORDS_INK },
  pace: { Card: Pace, ink: PACE_INK },
  pictures: { Card: Pictures, ink: PICTURES_INK },
  cuisines: { Card: Cuisines, ink: CUISINES_INK },
  'roll-call': { Card: RollCall, ink: ROLL_CALL_INK },
  together: { Card: Together, ink: TOGETHER_INK },
  unlocks: { Card: Unlocks, ink: UNLOCKS_INK },
  'year-span': { Card: YearSpan, ink: YEAR_SPAN_INK },
  records: { Card: Records, ink: RECORDS_INK },
  next: { Card: Next, ink: NEXT_INK },
  'furthest-apart': { Card: FurthestApart, ink: FURTHEST_APART_INK },
  'water-share': { Card: WaterShare, ink: WATER_SHARE_INK },
  summits: { Card: Summits, ink: SUMMITS_INK },
  continents: { Card: Continents, ink: CONTINENTS_INK },
  divisions: { Card: Divisions, ink: DIVISIONS_INK },
  'screen-time': { Card: ScreenTime, ink: SCREEN_TIME_INK },
  pages: { Card: Pages, ink: PAGES_INK },
};

/** The card for a kind. */
export function cardFor(kind: StatKind): CardEntry<StatKind> {
  // One cast, here: the table is checked kind by kind above, and a stat always goes to the card of its own kind.
  return CARDS[kind] as unknown as CardEntry<StatKind>;
}
