import type { ItemView } from '@/core';

/**
 * The four things a list of places can be narrowed by. Within one of them,
 * choosing two means either ("Italian or French"); across them, all must hold
 * ("Italian or French, in Soho, tagged date night"). The map and the list under
 * it are narrowed together.
 */
export type Facet = 'areas' | 'cuisines' | 'prices' | 'tags';

export const FACETS: readonly Facet[] = ['areas', 'cuisines', 'prices', 'tags'];

export type Filters = Readonly<Record<Facet, readonly string[]>>;

export const NO_FILTERS: Filters = { areas: [], cuisines: [], prices: [], tags: [] };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** What an item has to offer under one heading. A place with no price simply has none. */
export function valuesOf(item: Pick<ItemView, 'subtitle' | 'group' | 'facts' | 'tags'>, facet: Facet): string[] {
  const one = (value: unknown) => (typeof value === 'string' && value.trim() ? [value.trim()] : []);
  switch (facet) {
    case 'areas':
      return one(item.subtitle);
    case 'cuisines':
      return one(item.group);
    case 'prices':
      return one(item.facts?.price);
    case 'tags':
      return (item.tags ?? []).flatMap(one);
  }
}

function holds(item: ItemView, filters: Filters, facet: Facet): boolean {
  const wanted = filters[facet];
  if (wanted.length === 0) return true;
  const has = valuesOf(item, facet);
  return wanted.some((want) => has.some((value) => same(value, want)));
}

export function matches(item: ItemView, filters: Filters): boolean {
  return FACETS.every((facet) => holds(item, filters, facet));
}

export function applyFilters<T extends ItemView>(items: readonly T[], filters: Filters): T[] {
  return isFiltering(filters) ? items.filter((item) => matches(item, filters)) : [...items];
}

export const countChosen = (filters: Filters) => FACETS.reduce((sum, facet) => sum + filters[facet].length, 0);

export const isFiltering = (filters: Filters) => countChosen(filters) > 0;

/** Choose a value, or let it go if it was chosen. */
export function toggle(filters: Filters, facet: Facet, value: string): Filters {
  const chosen = filters[facet];
  const next = chosen.some((one) => same(one, value)) ? chosen.filter((one) => !same(one, value)) : [...chosen, value.trim()];
  return { ...filters, [facet]: next };
}

export const clearFacet = (filters: Filters, facet: Facet): Filters => ({ ...filters, [facet]: [] });

export interface Option {
  value: string;
  /** How many places would be showing with this chosen, given everything chosen under the other headings. */
  count: number;
  chosen: boolean;
}

/**
 * Everything that can be chosen under one heading, each with how many places it
 * would leave. The count ignores what is chosen under the same heading (those
 * are alternatives) and respects the others. Something chosen stays on offer
 * even when nothing has it any more, so that it can be let go.
 */
export function optionsFor(items: readonly ItemView[], filters: Filters, facet: Facet): Option[] {
  const others = clearFacet(filters, facet);
  const counts = new Map<string, { value: string; count: number }>();
  const note = (value: string, add: number) => {
    const key = value.trim().toLowerCase();
    const known = counts.get(key);
    if (known) known.count += add;
    else counts.set(key, { value: value.trim(), count: add });
  };
  for (const item of items) {
    const showing = matches(item, others);
    for (const value of new Set(valuesOf(item, facet))) note(value, showing ? 1 : 0);
  }
  for (const value of filters[facet]) note(value, 0);

  const options = [...counts.values()].map(({ value, count }) => ({
    value,
    count,
    chosen: filters[facet].some((one) => same(one, value)),
  }));
  if (facet === 'prices') return options.sort((a, b) => a.value.length - b.value.length || a.value.localeCompare(b.value, 'en'));
  if (facet === 'tags') return options.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'en'));
  return options.sort((a, b) => a.value.localeCompare(b.value, 'en'));
}

/** Filters with anything dropped that no item offers any longer (a tag taken off its last place). */
export function prune(filters: Filters, items: readonly ItemView[]): Filters {
  let changed = false;
  const out = { ...filters } as Record<Facet, readonly string[]>;
  for (const facet of FACETS) {
    if (filters[facet].length === 0) continue;
    const offered = items.flatMap((item) => valuesOf(item, facet));
    const kept = filters[facet].filter((want) => offered.some((value) => same(value, want)));
    if (kept.length !== filters[facet].length) {
      out[facet] = kept;
      changed = true;
    }
  }
  return changed ? out : filters;
}

const either = (values: readonly string[]) =>
  values.length <= 1 ? (values[0] ?? '') : `${values.slice(0, -1).join(', ')} or ${values[values.length - 1]}`;

/** "Italian or French, in Soho, ££, tagged date night". Empty when nothing is chosen. */
export function describe(filters: Filters): string {
  const parts: string[] = [];
  if (filters.cuisines.length) parts.push(either(filters.cuisines));
  if (filters.areas.length) parts.push(`in ${either(filters.areas)}`);
  if (filters.prices.length) parts.push(either(filters.prices));
  if (filters.tags.length) parts.push(`tagged ${either(filters.tags)}`);
  return parts.join(', ');
}
