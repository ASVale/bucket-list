/** What the drawings need to know about a thing, read from its list and checked. */
import type { Collection, Item } from '@/core';
import { FACT, numericFact, topicOf } from '@/core/rewards/topics';
import type { Topic } from '@/core/rewards/types';
import { cardLook, DOODLES } from '@/ui/launcher/cardLook';

import { OUTLINES } from './outlines';

export type Kind =
  | 'ticket' | 'pan' | 'country' | 'scarf' | 'mat' | 'vial' | 'book' | 'tool' | 'plate' | 'tape' | 'map' | 'fell' | 'gift'
  | 'sleeve' | 'card';

export interface Thing {
  kind: Kind;
  id: string;
  title: string;
  /** What it goes by where there is little room. */
  short: string;
  /** Its list's name. */
  list: string;
  colour?: string;
  pair?: readonly [string, string];
  shape?: 'round' | 'square';
  year?: number;
  minutes?: number;
  /** In metres. */
  height?: number;
  /** A key of `OUTLINES`. */
  outline: string;
  /** Coloured card, and the pencil drawing for the corner of it. */
  stock: string;
  doodle: string;
}

const BY_TOPIC: Partial<Record<Topic, Kind>> = {
  film: 'ticket', series: 'tape', book: 'book', album: 'sleeve', recipe: 'pan', restaurant: 'plate', country: 'country',
  ground: 'scarf', pub: 'mat', swim: 'vial', walk: 'fell', diy: 'tool', gift: 'gift',
};
/** For a list about something of its owner's own, shown as one of these: the thing it is shown as. */
const BY_FORM: Partial<Record<Collection['formId'], Kind>> = {
  'cinema-tickets': 'ticket', 'tape-shelf': 'tape', 'bedside-books': 'book', 'beer-mats': 'mat', 'fell-skyline': 'fell',
  'parcel-pile': 'gift', 'shadow-board': 'tool',
};

function kindOf(collection: Collection): Kind {
  const topic = topicOf(collection);
  if (topic === 'walk' && (collection.formId === 'contour-map' || /\bparks?\b/i.test(`${collection.title} ${collection.wording.noun}`))) return 'map';
  return (topic ? BY_TOPIC[topic] : BY_FORM[collection.formId]) ?? 'card';
}

/** A colour somebody's list says something is. It goes into a drawing as it stands, so it is six figures or nothing. */
const colour = (value: unknown): string | undefined => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined);
const firstColour = (facts: Item['facts'], keys: readonly string[]) => keys.map((key) => colour(facts?.[key])).find(Boolean);

export function thingOf(collection: Collection, item: Item): Thing {
  const { facts } = item;
  const { stock, doodle } = cardLook(collection);
  const [a, b] = [colour(facts?.colourA), colour(facts?.colourB)];
  const short = typeof facts?.short === 'string' && facts.short.trim() ? facts.short.trim() : item.title;
  const outline = typeof facts?.iso2 === 'string' ? facts.iso2 : '';
  const kind = kindOf(collection);
  const about = firstColour(facts, ['spine', 'colour']);
  const year = numericFact(facts, FACT.year);
  const minutes = numericFact(facts, FACT.minutes);
  const height = numericFact(facts, FACT.height);
  return {
    // A country with no shape to draw is a card like any other.
    kind: kind === 'country' && !Object.hasOwn(OUTLINES, outline) ? 'card' : kind,
    id: item.id, title: item.title, short, list: collection.title, outline, stock, doodle: DOODLES[doodle],
    ...(about && { colour: about }),
    ...(a && b && { pair: [a, b] as const }),
    ...(facts?.shape === 'square' && { shape: 'square' as const }),
    ...(year !== undefined && { year: Math.round(year) }),
    ...(minutes !== undefined && { minutes: Math.round(minutes) }),
    ...(height !== undefined && { height: Math.round(height) }),
  };
}
