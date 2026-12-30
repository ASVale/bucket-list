/**
 * A small cache for data that comes from the backend.
 *
 * - Shows what it has at once and refreshes it in the background when old.
 * - Two screens asking for the same thing at the same time cause one request.
 * - `mutate` changes what is shown straight away (optimistic updates). A
 *   request that was already on its way cannot overwrite the change.
 *
 * No React here; the hooks are in `src/state/social.ts`.
 */
import type { BackendError, Result } from './types';

export interface CacheEntry<T> {
  data: T | undefined;
  /** The last request failed; `data` may still hold an older answer. */
  error: BackendError | null;
  /** A request is on its way. */
  loading: boolean;
}

interface Slot {
  entry: CacheEntry<unknown>;
  /** When `data` last arrived; 0 means it is due for a refresh. */
  updatedAt: number;
  /** Goes up whenever `data` changes, to spot requests overtaken by a change. */
  revision: number;
  request: Promise<void> | null;
  /** How to ask again. */
  load: (() => Promise<Result<unknown>>) | null;
  listeners: Set<() => void>;
}

const EMPTY: CacheEntry<never> = { data: undefined, error: null, loading: false };

export interface CacheOptions {
  now?: () => number;
  /** Answers newer than this are not asked for again. */
  staleMs?: number;
  /** Entries nobody is looking at are dropped beyond this many. */
  maxUnused?: number;
}

export class ResourceCache {
  private slots = new Map<string, Slot>();
  private readonly now: () => number;
  private readonly staleMs: number;
  private readonly maxUnused: number;

  constructor({ now = Date.now, staleMs = 30_000, maxUnused = 60 }: CacheOptions = {}) {
    this.now = now;
    this.staleMs = staleMs;
    this.maxUnused = maxUnused;
  }

  private slot(key: string): Slot {
    let slot = this.slots.get(key);
    if (!slot) {
      slot = { entry: EMPTY, updatedAt: 0, revision: 0, request: null, load: null, listeners: new Set() };
      this.slots.set(key, slot);
    }
    return slot;
  }

  private set(slot: Slot, change: Partial<CacheEntry<unknown>>): void {
    slot.entry = { ...slot.entry, ...change };
    slot.listeners.forEach((listener) => listener());
  }

  /** The same object until something changes, as React needs. */
  read<T>(key: string): CacheEntry<T> {
    return (this.slots.get(key)?.entry ?? EMPTY) as CacheEntry<T>;
  }

  subscribe(key: string, listener: () => void): () => void {
    const slot = this.slot(key);
    slot.listeners.add(listener);
    return () => {
      slot.listeners.delete(listener);
      this.dropUnused();
    };
  }

  /**
   * Make sure `key` is loaded and fresh. Joins a request already on its way.
   * With `force`, asks again however fresh the answer is.
   */
  load<T>(key: string, load: () => Promise<Result<T>>, { force = false } = {}): Promise<void> {
    const slot = this.slot(key);
    slot.load = load;
    if (slot.request) return slot.request;
    const fresh = slot.updatedAt > 0 && this.now() - slot.updatedAt < this.staleMs;
    if (fresh && !force) return Promise.resolve();
    return this.request(key, slot);
  }

  private request(key: string, slot: Slot): Promise<void> {
    const { load, revision } = slot;
    if (!load) return Promise.resolve();
    const current = () => this.slots.get(key) === slot;

    const request = load().then(
      (result) => {
        slot.request = null;
        // `clear()` was called meanwhile: this answer belongs to someone else.
        if (!current()) return;
        if (slot.revision !== revision) {
          // Changed here while asking, so the answer may be out of date.
          this.set(slot, { loading: false });
          slot.updatedAt = 0;
          if (slot.listeners.size > 0) return this.request(key, slot);
          return;
        }
        if (result.ok) {
          slot.revision += 1;
          slot.updatedAt = this.now();
          this.set(slot, { data: result.value, error: null, loading: false });
        } else {
          this.set(slot, { error: result.error, loading: false });
        }
      },
      () => {
        slot.request = null;
        if (current()) this.set(slot, { error: { kind: 'failed' }, loading: false });
      },
    );
    slot.request = request;
    this.set(slot, { loading: true });
    return request;
  }

  /**
   * Change what is shown now. Does nothing if there is nothing yet. Returns a
   * function that puts the old value back, if nothing newer has replaced it.
   */
  mutate<T>(key: string, change: (data: T) => T): () => void {
    const slot = this.slots.get(key);
    if (!slot || slot.entry.data === undefined) return () => {};
    const before = slot.entry.data;
    slot.revision += 1;
    const { revision } = slot;
    this.set(slot, { data: change(before as T) });
    return () => {
      if (slot.revision !== revision || this.slots.get(key) !== slot) return;
      slot.revision += 1;
      this.set(slot, { data: before });
    };
  }

  /** Mark everything whose key starts with `prefix` as old; reload what is on screen. */
  invalidate(prefix: string): void {
    for (const [key, slot] of this.slots) {
      if (!key.startsWith(prefix)) continue;
      slot.updatedAt = 0;
      // A request on its way may have asked too early: have it ask again.
      if (slot.request) slot.revision += 1;
      else if (slot.listeners.size > 0) void this.request(key, slot);
    }
  }

  /**
   * Forget everything, for when a different person (or nobody) is signed in.
   * Screens still showing go back to loading.
   */
  clear(): void {
    const old = [...this.slots.entries()];
    this.slots.clear();
    for (const [key, { listeners }] of old) {
      if (listeners.size === 0) continue;
      this.slot(key).listeners = listeners;
      listeners.forEach((listener) => listener());
    }
  }

  private dropUnused(): void {
    const unused = [...this.slots].filter(([, slot]) => slot.listeners.size === 0 && !slot.request);
    for (const [key] of unused.slice(0, Math.max(0, unused.length - this.maxUnused))) {
      this.slots.delete(key);
    }
  }
}

/** What the social hooks share. Cleared whenever the session changes. */
export const socialCache = new ResourceCache();
