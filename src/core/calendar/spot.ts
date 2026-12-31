/** What the main spot on Me shows, and when somebody is given their calendar. */
import { monthLater } from '../schedule/calendar';
import type { CalendarDate } from '../types';
import { FULL_FROM } from '../wrapped/stats';
import type { Happening } from './happenings';

/** How many things were ticked: going back to one is not another. */
export const thingsIn = (all: readonly Happening[]): number => all.filter(({ nth }) => nth === 1).length;

export interface Earning {
  things: number;
  /** The day the app was first opened, or null while that is not known. */
  firstOpen: CalendarDate | null;
  today: CalendarDate;
  /** It was given before. It is not taken back. */
  given: boolean;
}

/** Six things, or a month since the first day with at least one. */
export const hasCalendar = ({ things, firstOpen, today, given }: Earning): boolean =>
  given || things >= FULL_FROM || (things > 0 && firstOpen !== null && today >= monthLater(firstOpen));

export interface MainSpot {
  main: 'wrapped' | 'calendar' | 'sample';
  /** The calendar comes straight after. */
  below: boolean;
}

export function mainSpot({ calendar, wrapped, prompt }: {
  /** They have their calendar. */
  calendar: boolean;
  /** They have a Wrapped of their own to open. */
  wrapped: boolean;
  /** It is December or January. */
  prompt: boolean;
}): MainSpot {
  if (prompt && wrapped) return { main: 'wrapped', below: calendar };
  if (calendar) return { main: 'calendar', below: false };
  return { main: wrapped ? 'wrapped' : 'sample', below: false };
}
