import { dateIn, type CalendarDate } from '@/core';

/**
 * Today, for the words beside a date. Read as it is drawn: `useList` draws a list
 * again at midnight if anything on it has a date.
 */
export const useToday = (): CalendarDate => dateIn(new Date());
