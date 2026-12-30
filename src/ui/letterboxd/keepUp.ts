/** Asks the source for what is new in a member's diary and puts it on their list. */
import { useEffect } from 'react';

import type { CollectionId } from '@/core';
import { filmsFrom } from '@/core/letterboxd';
import { filmSource } from '@/services/letterboxd';
import { feedIsOn, useFeedIsOn, useLetterboxd } from '@/state/letterboxd';
import { useStore } from '@/state/store';

import { bringFilms } from './bringFilms';

const HOUR = 60 * 60 * 1000;

const asking = new Map<CollectionId, Promise<void>>();
const age = (iso: string | undefined, now: number) => (iso ? now - Date.parse(iso) : Infinity);

/** Where it is allowed and possible, and somebody is being followed. */
function mayAsk(listId: CollectionId): boolean {
  const { following, pretend } = useLetterboxd.getState();
  return feedIsOn() && filmSource(pretend).works && Object.hasOwn(following, listId);
}

/** One look at the diary. Two at once are the same one. */
export function checkNow(listId: CollectionId): Promise<void> {
  const already = asking.get(listId);
  if (already) return already;
  if (!mayAsk(listId)) return Promise.resolve();
  useLetterboxd.getState().setAsking(listId, true);
  const look = ask(listId).finally(() => {
    asking.delete(listId);
    useLetterboxd.getState().setAsking(listId, false);
  });
  asking.set(listId, look);
  return look;
}

async function ask(listId: CollectionId): Promise<void> {
  const { following, pretend, heard } = useLetterboxd.getState();
  const { username, checkedAt } = following[listId];
  const answer = await filmSource(pretend).latest(username);
  // Disconnected, deleted or switched off while it was being asked.
  const now = useLetterboxd.getState().following[listId];
  if (!feedIsOn() || !now || !useStore.getState().lists[listId]) return;
  // Given another name meanwhile: that is the one wanted.
  if (now.username !== username) return ask(listId);
  const at = new Date().toISOString();
  if (!answer.ok) {
    heard(listId, { askedAt: at, trouble: answer.trouble });
    return;
  }
  const seen = new Set(now.seen);
  const fresh = answer.lines.filter(({ print }) => !seen.has(print));
  const fates = fresh.length > 0 ? (bringFilms({ listId }, filmsFrom(fresh), false)?.fates ?? []) : [];
  const added = fates.filter(({ outcome }) => outcome === 'new').length;
  const changed = fates.filter(({ outcome }) => outcome === 'changed').length;
  heard(listId, {
    askedAt: at, checkedAt: at, trouble: undefined,
    seen: answer.lines.map(({ print }) => print),
    ...(added + changed > 0 && { news: { added, changed, at, ...(checkedAt && { since: checkedAt }) } }),
  });
}

/** Whether a list that has just been opened should have its diary looked at. */
export function isDue(listId: CollectionId, now: number): boolean {
  if (!mayAsk(listId)) return false;
  const { askedAt, trouble } = useLetterboxd.getState().following[listId];
  // A name nobody has will not have become somebody's: that waits to be put right.
  return trouble !== 'unknown' && age(askedAt, now) > HOUR;
}

/** On a films list's own page: looks when it is opened, at most once an hour. */
export function useKeepUp(listId: CollectionId): void {
  const on = useFeedIsOn();
  const ready = useLetterboxd((state) => state.hydrated);
  const listReady = useStore((state) => state.hydrated);
  useEffect(() => {
    if (on && ready && listReady && isDue(listId, Date.now())) void checkNow(listId);
  }, [on, ready, listReady, listId]);
}
