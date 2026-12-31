import type { ItemView, Sentiment, Wording } from '@/core';

export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 1 → "1st", 12 → "12th", 23 → "23rd" */
export function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`;
}

export interface SentimentWords {
  label: string;
  detail: string;
}

/** The three answers to "how was it?", in terms of the list's own noun. */
export function sentimentWords(wording: Wording): Record<Sentiment, SentimentWords> {
  return {
    loved: { label: 'Loved it', detail: `a favourite ${wording.noun}` },
    liked: { label: 'Liked it', detail: `a good ${wording.noun}` },
    meh: { label: 'Meh', detail: `just another ${wording.noun}` },
  };
}

/**
 * What is thrown away with an item, or null if nothing hangs on it: "Its tick,
 * date and rating go with it. It cannot be undone."
 */
export function goesWith(item: Pick<ItemView, 'status' | 'doneAt' | 'score' | 'note' | 'dueOn' | 'details' | 'picture' | 'visits'>): string | null {
  const parts = [
    item.status === 'done' ? 'tick' : null,
    item.status === 'done' && item.doneAt ? 'date' : null,
    item.score !== undefined ? 'rating' : null,
    item.note ? 'note' : null,
    item.picture ? 'picture' : null,
    item.details?.kind === 'recipe' ? 'recipe' : null,
    item.dueOn ? 'due date' : null,
    item.visits?.length === 1 ? 'later visit' : item.visits?.length ? `${item.visits.length} later visits` : null,
  ].filter((part) => part !== null);
  if (parts.length === 0) return null;
  const said = parts.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return `Its ${said} ${parts.length === 1 && (item.visits?.length ?? 0) < 2 ? 'goes' : 'go'} with it. It cannot be undone.`;
}

/** 155 → "2 h 35 min" */
export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** How many questions are left, in words. */
export function questionsLeft(count: number, asked: number): string {
  if (asked === 0) return count === 1 ? 'One quick question' : `About ${count} quick questions`;
  return count === 1 ? 'Last one' : `About ${count} more`;
}

/** The generic facts worth printing on an item's card, in a fixed order. */
export function specimenLines(facts: Record<string, string | number> | undefined): [string, string][] {
  const lines: [string, string][] = [];
  if (!facts) return lines;
  const { number, year, minutes, tempC, pickedBy } = facts;
  if (number !== undefined && number !== '') lines.push(['Number', String(number)]);
  if (year !== undefined && year !== '') lines.push(['Year', String(year)]);
  if (typeof minutes === 'number' && minutes > 0) lines.push(['Time', duration(minutes)]);
  if (typeof tempC === 'number') lines.push(['Temperature', `${tempC} °C`]);
  if (typeof pickedBy === 'string' && pickedBy) lines.push(['Picked by', pickedBy]);
  return lines;
}
