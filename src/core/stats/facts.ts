import type { ItemView } from '../types';

/** How a numeric fact is spoken of. Keyed by the fact's name, never by list. */
interface FactWords {
  low: string;
  high: string;
  say(value: number): string;
  /** What the values add up to, where adding them up means something. */
  sum?(value: number): string;
}

const plain = (value: number) =>
  value.toFixed(Number.isInteger(value) ? 0 : 1).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const hours = (minutes: number) => {
  const whole = Math.round(minutes);
  const [h, m] = [Math.floor(whole / 60), whole % 60];
  return h === 0 ? `${m} min` : m === 0 ? `${plain(h)} h` : `${plain(h)} h ${m} min`;
};
const pounds = (value: number) => `£${plain(value)}`;

const WORDS: Record<string, FactWords> = {
  year: { low: 'Oldest', high: 'Newest', say: (value) => String(value) },
  minutes: { low: 'Shortest', high: 'Longest', say: hours, sum: hours },
  pages: {
    low: 'Shortest',
    high: 'Longest',
    say: (value) => `${plain(value)} pages`,
    sum: (value) => `${plain(value)} pages`,
  },
  tempC: { low: 'Coldest', high: 'Warmest', say: (value) => `${plain(value)} °C` },
  cost: { low: 'Cheapest', high: 'Dearest', say: pounds, sum: pounds },
  price: { low: 'Cheapest', high: 'Dearest', say: pounds, sum: pounds },
  seasons: {
    low: 'Fewest seasons',
    high: 'Most seasons',
    say: plain,
    sum: (value) => `${plain(value)} seasons`,
  },
  metres: { low: 'Lowest', high: 'Highest', say: (value) => `${plain(value)} m` },
  km: {
    low: 'Shortest',
    high: 'Longest',
    say: (value) => `${plain(value)} km`,
    sum: (value) => `${plain(value)} km`,
  },
};

/** Numbers that only name a thing or place it on a page. */
const NOT_MEASURES = new Set(['number', 'id', 'order', 'index', 'rank', 'lat', 'lng']);

/** "distanceMiles" → "distance miles", for facts nobody has given words to. */
const spaced = (key: string) =>
  key.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();

function wordsFor(key: string): FactWords {
  const name = spaced(key);
  return WORDS[key] ?? { low: `Lowest ${name}`, high: `Highest ${name}`, say: plain };
}

export interface Extreme {
  label: string;
  value: string;
  item: ItemView;
  /** Other done items with exactly the same value. */
  alsoCount: number;
}

export interface FactSummary {
  key: string;
  low: Extreme;
  high: Extreme;
  total: { value: string } | null;
  /** How many done items carry the fact, out of how many done. */
  known: number;
  done: number;
}

/** Fewer than this and "coldest" would only mean "the colder one". */
export const MIN_FOR_FACT = 3;

/**
 * Superlatives among the things done, one summary per numeric fact. A fact
 * qualifies when at least three done items carry it, they are at least half of
 * what is done, and the values are not all the same.
 */
export function factSummaries(items: readonly ItemView[]): FactSummary[] {
  const done = items.filter((item) => item.status === 'done');
  const values = new Map<string, { item: ItemView; value: number }[]>();
  for (const item of done) {
    for (const [key, value] of Object.entries(item.facts ?? {})) {
      if (typeof value !== 'number' || !Number.isFinite(value) || NOT_MEASURES.has(key)) continue;
      values.set(key, [...(values.get(key) ?? []), { item, value }]);
    }
  }
  return [...values].flatMap(([key, known]): FactSummary[] => {
    if (known.length < MIN_FOR_FACT || known.length * 2 < done.length) return [];
    const numbers = known.map(({ value }) => value);
    const [least, most] = [Math.min(...numbers), Math.max(...numbers)];
    if (least === most) return [];
    const words = wordsFor(key);
    const extreme = (label: string, value: number): Extreme => {
      const holders = known.filter((one) => one.value === value);
      return { label, value: words.say(value), item: holders[0].item, alsoCount: holders.length - 1 };
    };
    return [
      {
        key,
        low: extreme(words.low, least),
        high: extreme(words.high, most),
        total: words.sum ? { value: words.sum(numbers.reduce((a, b) => a + b, 0)) } : null,
        known: known.length,
        done: done.length,
      },
    ];
  });
}
