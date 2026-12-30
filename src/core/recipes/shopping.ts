/** From a recipe to a shopping list: what to call things, and what is there already. */
import { foldForSearch, wordsOf } from '../social/text';
import type { Ingredient, ItemId, Status } from '../types';

/** Words that do not change what you pick up in the shop. */
const PASSING = new Set([
  'fresh', 'freshly', 'large', 'small', 'medium', 'big', 'ripe', 'good', 'quality', 'free', 'range', 'of', 'a', 'an',
  'the', 'some', 'about', 'extra', 'finely', 'roughly', 'thinly', 'chopped', 'sliced', 'diced', 'grated', 'crushed',
  'peeled', 'ground', 'cold', 'warm', 'hot', 'softened', 'melted', 'leftover', 'plus', 'more',
]);

const singular = (word: string) => {
  if (word.length <= 3 || /(?:ss|us|is)$/.test(word)) return word;
  if (/(?:toe|toes)$/.test(word)) return word.replace(/es?$/, '');
  if (/ies$/.test(word)) return `${word.slice(0, -3)}y`;
  if (/(?:ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (/aves$/.test(word)) return `${word.slice(0, -3)}f`;
  return word.endsWith('s') ? word.slice(0, -1) : word;
};

/** "2 onions, finely sliced" is bought as "Onions". */
export function shoppingName(name: string): string {
  const bought = name.replace(/\s*\([^)]*\)/g, '').split(',')[0].replace(/\s+(?:for|to)\s+(?:serv|garnish|fry|dust|greas|finish).*$/i, '').trim();
  const kept = bought || name.trim();
  return kept.charAt(0).toUpperCase() + kept.slice(1);
}

/** The same for "Red onions" and "red onion, chopped": how two things are told to be one. */
export function shoppingKey(name: string): string {
  const words = wordsOf(foldForSearch(shoppingName(name))).map(singular);
  const telling = words.filter((word) => !PASSING.has(word));
  return (telling.length > 0 ? telling : words).sort().join(' ');
}

/** Hardly ever bought for one dish, so not chosen to begin with. */
export const isStaple = (name: string): boolean =>
  /^(?:(?:sea|table|flaky|fine) )?(?:salt|water|ice|ice cubes)\b|^(?:boiling|cold|hot|warm|iced) water\b|^(?:freshly )?(?:ground )?(?:black )?pepper$|^salt and (?:black )?pepper/i.test(
    shoppingName(name),
  );

export interface ShoppingLine {
  title: string;
  /** The quantity to buy, as shown when it was chosen. */
  quantity?: string;
}

export interface ShoppingPlan {
  /** Not on the list at all. */
  add: ShoppingLine[];
  /** Ticked off on the list: put back rather than written a second time. */
  back: { id: ItemId; title: string }[];
  /** Waiting there already, by the name it has on the list. */
  waiting: string[];
}

/** What adding these ingredients to a list would do. Nothing is ever added twice. */
export function planShopping(
  chosen: readonly Ingredient[],
  there: readonly { id: ItemId; title: string; status: Status }[],
): ShoppingPlan {
  const plan: ShoppingPlan = { add: [], back: [], waiting: [] };
  const known = new Map<string, { id: ItemId; title: string; status: Status }>();
  for (const item of there) {
    const key = shoppingKey(item.title);
    if (known.get(key)?.status !== 'todo') known.set(key, item);
  }
  const lines = new Map<string, ShoppingLine>();
  for (const { quantity, name } of chosen) {
    const key = shoppingKey(name);
    const same = known.get(key);
    if (same) {
      if (same.status === 'todo') {
        if (!plan.waiting.includes(same.title)) plan.waiting.push(same.title);
      } else if (!plan.back.some(({ id }) => id === same.id)) plan.back.push({ id: same.id, title: same.title });
      continue;
    }
    const before = lines.get(key);
    if (!before) lines.set(key, { title: shoppingName(name), ...(quantity && { quantity }) });
    // Butter for the pastry and butter for the tin: one line, both amounts.
    else if (quantity) before.quantity = before.quantity ? `${before.quantity} + ${quantity}` : quantity;
  }
  plan.add = [...lines.values()];
  return plan;
}
