import type { Collection, CollectionId, Tracker } from '@/core';

/**
 * Words the person typed that have since been taken away: an item removed or
 * renamed, a note rubbed out, a list deleted. For anything that keeps a copy of
 * what the lists say outside the lists (painted artwork kept for next time,
 * `src/forms/shared/saved.web.ts`): it has to forget when the person does.
 */
interface Lists {
  lists: Record<CollectionId, Collection>;
  trackers: Record<CollectionId, Tracker>;
}

function wordsOf(list: Collection | undefined, tracker: Tracker | undefined): Set<string> {
  const words = new Set<string>();
  if (list) words.add(list.title);
  for (const item of [...(list?.items ?? []), ...(tracker?.customItems ?? [])]) {
    words.add(item.title);
    if (item.subtitle) words.add(item.subtitle);
  }
  for (const entry of Object.values(tracker?.entries ?? {})) {
    if (entry.note) words.add(entry.note);
    for (const visit of entry.visits ?? []) if (visit.note) words.add(visit.note);
  }
  return words;
}

/** Whether anything written in `before` is not written anywhere in the same list now. */
export function somethingGone(before: Lists, now: Lists): boolean {
  for (const id of Object.keys(before.lists) as CollectionId[]) {
    if (before.lists[id] === now.lists[id] && before.trackers[id] === now.trackers[id]) continue;
    const left = wordsOf(now.lists[id], now.trackers[id]);
    for (const word of wordsOf(before.lists[id], before.trackers[id])) if (!left.has(word)) return true;
  }
  return false;
}

/** Call `forget` whenever something written is taken away. Returns the way to stop. */
export function watchWording(
  store: { subscribe(listener: (now: Lists, before: Lists) => void): () => void },
  forget: () => void,
): () => void {
  return store.subscribe((now, before) => {
    if (now.lists === before.lists && now.trackers === before.trackers) return;
    if (somethingGone(before, now)) forget();
  });
}
