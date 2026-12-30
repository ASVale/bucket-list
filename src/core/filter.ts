import type { ItemView, Status } from './types';

export interface ListFilter {
  /** 'all' or undefined shows both states. */
  status?: Status | 'all';
  /** Exact match on `item.group`. */
  group?: string;
  /** Item must carry this tag. */
  tag?: string;
  /**
   * 'overdue', or 'soon' for due today or in the next six days. Only to-do
   * items have a due date to go by.
   */
  due?: 'soon' | 'overdue';
  /** Case-insensitive match on title, subtitle, note and what goes into a recipe. */
  query?: string;
}

export type SortKey =
  /** To-do in queue order, then done most-recent first (the order views arrive in). */
  | 'rank'
  | 'az'
  /** Most recently done first; to-do items after, in queue order. */
  | 'recent'
  /** Highest score first; unrated and to-do items after. */
  | 'score'
  /** Soonest due first (so overdue leads), then undated to-do items, then done. */
  | 'due';

/** Whether a view is overdue, or due today or within the next six days. */
export function isDue(view: ItemView, due: 'soon' | 'overdue'): boolean {
  return due === 'overdue' ? view.due === 'overdue' : view.due === 'today' || view.due === 'soon';
}

export function matches(view: ItemView, filter: ListFilter): boolean {
  if (filter.status && filter.status !== 'all' && view.status !== filter.status) return false;
  if (filter.group && view.group !== filter.group) return false;
  if (filter.tag && !(view.tags ?? []).includes(filter.tag)) return false;
  if (filter.due && !isDue(view, filter.due)) return false;
  const query = filter.query?.trim().toLowerCase();
  if (query) {
    const ingredients = view.details?.ingredients.map(({ name }) => name) ?? [];
    const haystack = [view.title, view.subtitle, view.note, ...ingredients].filter(Boolean).join(' ').toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  return true;
}

export function applyFilter(views: readonly ItemView[], filter: ListFilter): ItemView[] {
  return views.filter((view) => matches(view, filter));
}

/** Stable sort; never mutates its input. */
export function sortViews(views: readonly ItemView[], key: SortKey): ItemView[] {
  const indexed = views.map((view, index) => ({ view, index }));
  const compare = (a: ItemView, b: ItemView): number => {
    switch (key) {
      case 'az':
        return a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
      case 'recent': {
        if (a.status !== b.status) return a.status === 'done' ? -1 : 1;
        if (a.status === 'done') return (b.doneAt ?? '').localeCompare(a.doneAt ?? '');
        return 0;
      }
      case 'score': {
        const aRated = a.score !== undefined;
        const bRated = b.score !== undefined;
        if (aRated !== bRated) return aRated ? -1 : 1;
        if (aRated && bRated) return (b.score as number) - (a.score as number);
        return 0;
      }
      case 'due': {
        if (a.status !== b.status) return a.status === 'todo' ? -1 : 1;
        if (!a.dueOn || !b.dueOn) return a.dueOn ? -1 : b.dueOn ? 1 : 0;
        // All-day things come before timed ones on the same day.
        const [aKey, bKey] = [`${a.dueOn} ${a.dueAt ?? ''}`, `${b.dueOn} ${b.dueAt ?? ''}`];
        return aKey < bKey ? -1 : aKey > bKey ? 1 : 0;
      }
      case 'rank':
      default:
        return 0;
    }
  };
  indexed.sort((a, b) => compare(a.view, b.view) || a.index - b.index);
  return indexed.map((entry) => entry.view);
}

/** Distinct groups in first-seen order. */
export function groupsOf(views: readonly ItemView[]): string[] {
  const groups: string[] = [];
  for (const view of views) {
    if (view.group && !groups.includes(view.group)) groups.push(view.group);
  }
  return groups;
}

/** Distinct tags in first-seen order. */
export function tagsOf(views: readonly ItemView[]): string[] {
  const tags: string[] = [];
  for (const view of views) {
    for (const tag of view.tags ?? []) {
      if (!tags.includes(tag)) tags.push(tag);
    }
  }
  return tags;
}
