/**
 * Saves every list under keys of its own, and reads them back.
 *
 * What makes it safe to be stopped at any moment, by a crash or a full disk:
 *  1. nothing is written over. A changed list goes to new keys, its parts first
 *     and its head last, so a head that is there has all of itself behind it;
 *  2. then the index is written, which says that the new one is the one;
 *  3. only then are the old keys removed.
 * Stopped before 2, the list is as it was, or as it is now if its head made it.
 * Stopped before 3, there is something left over, and it is removed next time.
 *
 * What cannot be read is never written over or thrown away: a damaged list is
 * shown with whatever could be read of it, the keys it was in are set aside until
 * the person says otherwise, and if storage itself will not answer, nothing is
 * saved at all until it does.
 */
import type { CollectionId } from '@/core';

import { headKey, INDEX_KEY, LEGACY_KEY, parseKey, partKey, type ListKey } from './keys';
import type { Port } from './port';
import { decode, encode, headIn, linesIn, settle, sliceOf, type Read, type Slice } from './records';
import { join, samePiece, split, type Piece, type Saved } from './types';

export interface IndexRow {
  /** Which writing of the list counts. */
  g: number;
  /** Enough to show it by if the rest of it is lost: title, style, and whether it came with the app. */
  t?: string;
  f?: string;
  s?: 1;
}
interface Aside {
  /** Null for the old single file, whose lists cannot be told apart. */
  id: CollectionId | null;
  title: string;
  got: number;
  had: number | null;
  keys: string[];
}
interface Index {
  v: number;
  gen: number;
  order: CollectionId[];
  removed: CollectionId[];
  lists: Record<CollectionId, IndexRow>;
  /** Damaged things, as they were found. */
  aside: Aside[];
}

export type Damage = Omit<Aside, 'keys'>;

export interface Report {
  /** Lists whose last changes are only in memory. Null when everything is saved. */
  unsaved: { ids: CollectionId[]; full: boolean } | null;
  /** Storage would not answer, so what is in memory is not what was saved, and nothing is being saved. */
  unread: boolean;
  damaged: Damage[];
}

export interface KeeperOptions {
  port: Port;
  version: number;
  /** Bring what an older version saved up to `version`. */
  upgrade(saved: unknown, version: number): Partial<Saved>;
  /** What to show of a list when nothing but its row in the index is left, or not even that. */
  blank(id: CollectionId, row: IndexRow | undefined): { title: string; piece: Piece };
  isFull(error: unknown): boolean;
  onReport(report: Report): void;
  /** Between tries at reading. */
  pause?: (ms: number) => Promise<void>;
}

/** How a list was last written. */
interface Kept {
  /** Null after loading, until the first save shows which things in memory it is. */
  piece: Piece | null;
  gen: number;
  slices: Slice[];
}

const READ_TRIES = 3;
const PAUSE_MS = 150;
/** Values asked for at once, so that they are never all in one message. */
const AT_ONCE = 12;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : [];

export type Keeper = ReturnType<typeof createKeeper>;

export function createKeeper({ port, version, upgrade, blank, isFull, onReport, pause = (ms) => new Promise((done) => setTimeout(done, ms)) }: KeeperOptions) {
  /** Until lists have been read, what is in memory is only the examples, and saving it would lose them. */
  let mode: 'waiting' | 'unread' | 'ready' = 'waiting';
  /** The state to save, and whether anything has asked since the last time. */
  let latest: Saved | null = null;
  let asked = false;
  /** Reading, saving and erasing, one at a time. */
  let tail: Promise<unknown> = Promise.resolve();
  /** Goes up when everything is erased or read again, so that a save under way stops. */
  let turn = 0;

  let gen = 0;
  let kept = new Map<CollectionId, Kept>();
  let indexText = '';
  let aside: Aside[] = [];
  /** Nothing needs these any more, once the index has been written. */
  let spent = new Set<string>();
  /**
   * While the old single key is still what counts: all that has been written in
   * its place. It goes when every bit of that has been read back.
   */
  let moving: Map<string, string> | null = null;
  /** Written since the index last was. */
  let pending = new Set<CollectionId>();
  let unsaved: Report['unsaved'] = null;

  let told = '';
  const report = () => {
    const now: Report = { unsaved, unread: mode === 'unread', damaged: aside.map(({ keys: _keys, ...damage }) => damage) };
    if (JSON.stringify(now) === told) return;
    told = JSON.stringify(now);
    onReport(now);
  };
  const next = <T>(job: () => Promise<T>): Promise<T> => {
    const done = tail.then(job);
    tail = done.catch(() => {});
    return done;
  };

  // --- Reading -----------------------------------------------------------------

  async function patiently<T>(read: () => Promise<T>): Promise<T> {
    for (let left = READ_TRIES - 1; ; left--) {
      try {
        return await read();
      } catch (error) {
        if (left === 0) throw error;
        await pause(PAUSE_MS);
      }
    }
  }

  /** `anyway`: one that cannot be read counts as one that is not there. */
  async function readAll(keys: readonly string[], anyway: boolean): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    const take = (some: readonly string[], values: (string | null)[]) =>
      values.forEach((value, at) => value !== null && found.set(some[at]!, value));
    for (let at = 0; at < keys.length; at += AT_ONCE) {
      const some = keys.slice(at, at + AT_ONCE);
      try {
        take(some, await port.read(some));
      } catch {
        // One bad row fails the whole question on Android, so they are asked for one by one.
        for (const key of some) {
          try {
            take([key], await patiently(() => port.read([key])));
          } catch (error) {
            if (!anyway) throw error;
          }
        }
      }
    }
    return found;
  }

  function indexIn(text: string | undefined): Index | null {
    if (text === undefined) return null;
    try {
      const { v, gen: at, order, removed, lists, aside: set } = JSON.parse(text) as Partial<Index>;
      if (typeof v !== 'number' || typeof at !== 'number' || !isRecord(lists)) return null;
      const rows = Object.entries(lists).filter(([id, row]) => id !== '__proto__' && isRecord(row) && typeof row.g === 'number');
      const damaged = (Array.isArray(set) ? set : []).filter((one) => isRecord(one) && Array.isArray(one.keys));
      return { v, gen: at, order: strings(order), removed: strings(removed), lists: Object.fromEntries(rows), aside: damaged };
    } catch {
      return null;
    }
  }

  /** One writing of a list, with the parts its head names. */
  async function readList(id: string, at: number, headText: string | undefined, anyway: boolean, known?: Piece): Promise<(Read & { v: number }) | null> {
    const first = linesIn(headText ?? null);
    const head = headIn(first.lines);
    if (!head || head.id !== id) return null;
    const texts = await readAll(head.parts.map(([, name]) => partKey(id, name)), anyway);
    const parts = head.parts.map((row) => ({ row, ...linesIn(texts.get(partKey(id, row[1])) ?? null) }));
    // A part at a time: spreading a long list into one call is more than some engines allow.
    const lines = parts.reduce((all, part) => all.concat(part.lines), first.lines.slice(1));
    const read = decode(id, head, lines, known);
    const whole = read.whole && first.whole && parts.every((part) => part.whole);
    return { ...read, whole, v: head.v, slices: whole ? parts.map(({ row, lines: held }) => sliceOf(row, held)) : [] };
  }

  /** `anyway`: go on without whatever cannot be read, as the person asked. */
  async function read(anyway: boolean): Promise<Partial<Saved> | null> {
    const mine = ++turn;
    mode = 'waiting';
    latest = null;
    const all = await patiently(() => port.keys());
    const texts = await readAll([INDEX_KEY, LEGACY_KEY].filter((key) => all.includes(key)), anyway);
    const index = indexIn(texts.get(INDEX_KEY));
    const keys = all.flatMap((key) => parseKey(key) ?? []);
    const byList = new Map<string, ListKey[]>();
    for (const key of keys) byList.set(key.id, [...(byList.get(key.id) ?? []), key]);

    // --- What the old single key says, if it is still there.
    const legacyText = texts.get(LEGACY_KEY);
    let legacy: Partial<Saved> | null = null;
    if (legacyText !== undefined) {
      try {
        const { state, version: was } = JSON.parse(legacyText) as { state?: unknown; version?: unknown };
        if (isRecord(state)) legacy = upgrade(state, typeof was === 'number' ? was : 1);
      } catch {
        // Set aside below.
      }
    }
    const legacyPieces = legacy ? split(legacy) : new Map<string, Piece>();

    // --- The best writing of each list.
    const found = new Map<string, { read: Read; gen: number }>();
    const harmed: Aside[] = [];
    let oldest = index?.v ?? version;
    // One written after the index last was had just been finished when the app was stopped.
    const mayCount = ({ id, gen: at }: ListKey) => !index || at === index.lists[id]?.g || at > index.gen;
    const candidatesOf = (some: readonly ListKey[]) =>
      some.filter((key) => key.part === null && mayCount(key)).sort((a, b) => b.gen - a.gen);
    const heads = await readAll([...byList.values()].flatMap((some) => candidatesOf(some)[0]?.key ?? []), anyway);
    for (const [id, some] of byList) {
      const row = index?.lists[id];
      const candidates = candidatesOf(some);
      let best: { read: Read; gen: number } | null = null;
      for (const { key, gen: at } of candidates) {
        const text = heads.get(key) ?? (await readAll([key], anyway)).get(key);
        const one = await readList(id, at, text, anyway);
        if (!one?.whole) continue;
        // Written by a newer step of an update that was stopped half way: the older one still counts.
        if (index && one.v !== index.v && at !== row?.g) continue;
        best = { read: one, gen: at };
        if (one.v !== version) oldest = Math.min(oldest, one.v);
        break;
      }
      if (best) found.set(id, best);
    }
    const missing = index ? Object.keys(index.lists) : legacy ? [] : [...byList.keys()];
    for (const id of missing) {
      if (found.has(id)) continue;
      const row = index?.lists[id];
      const from = byList.get(id) ?? [];
      const instead = legacyPieces.get(id);
      if (instead) {
        found.set(id, { read: { piece: instead, got: 0, had: null, whole: false, slices: [] }, gen: 0 });
        continue;
      }
      // Without the index, parts with no head at all are a list that was never finished.
      if (!index && !from.some(({ part }) => part === null)) continue;
      const nothing = blank(id, row);
      const read = await salvage(id, nothing.piece, from, anyway);
      found.set(id, { read, gen: 0 });
      const title = read.piece.list?.title ?? read.piece.sample?.title ?? nothing.title;
      harmed.push({ id, title, got: read.got, had: read.had, keys: from.map(({ key }) => key) });
    }

    // --- From here on it is settled, so what is remembered can be changed.
    if (mine !== turn) return null;
    const older = oldest !== version;
    gen = Math.max(gen, index?.gen ?? 0, ...keys.map((key) => key.gen));
    aside = [...(index?.aside ?? []), ...harmed];
    if (all.includes(LEGACY_KEY) && !legacy && !index) aside.push({ id: null, title: '', got: 0, had: null, keys: [LEGACY_KEY] });
    moving = !index && legacy ? new Map() : null;
    pending = new Set();
    indexText = texts.get(INDEX_KEY) ?? '';
    kept = new Map();
    const wanted = new Set([INDEX_KEY, ...aside.flatMap((one) => one.keys)]);
    if (moving) wanted.add(LEGACY_KEY);
    for (const [id, { read, gen: at }] of found) {
      // After an update everything is written again, in the new shape.
      if (at === 0 || older) continue;
      kept.set(id, { piece: null, gen: at, slices: read.slices });
      keysOf(id, at, read.slices).forEach((key) => wanted.add(key));
    }
    spent = new Set(all.filter((key) => !wanted.has(key)));
    unsaved = null;
    mode = 'ready';
    report();

    const pieces = new Map(moving ? legacyPieces : []);
    for (const [id, { read }] of found) pieces.set(id, read.piece);
    if (pieces.size === 0 && !index && !legacy) return null;
    const order = index?.order ?? legacy?.order ?? [];
    const removed = strings(index?.removed ?? legacy?.removed).filter((id) => !found.has(id));
    // A list finished after the index was written is a new one, and those go to the front.
    const fresh = [...found].flatMap(([id, { gen: at }]) => (index && at > index.gen && !order.includes(id) ? [id] : []));
    const saved = join(pieces, [...fresh, ...strings(order)], removed);
    return older ? upgrade(saved, oldest) : saved;
  }

  /** Whatever can be read of a list with no writing that is whole. */
  async function salvage(id: string, known: Piece, from: readonly ListKey[], anyway: boolean): Promise<Read> {
    const newest = from.filter(({ part }) => part === null).sort((a, b) => b.gen - a.gen);
    const texts = await readAll(newest.map(({ key }) => key), anyway);
    for (const { key, gen: at } of newest) {
      const one = await readList(id, at, texts.get(key), anyway, known);
      if (one) return { ...one, slices: [] };
    }
    // No head: every line of anything it left behind, the oldest first so that the newest counts.
    const parts = [...from].sort((a, b) => a.gen - b.gen || (a.part ?? -1) - (b.part ?? -1)).map(({ key }) => key);
    const all = await readAll(parts, anyway);
    const lines = parts.reduce<ReturnType<typeof linesIn>['lines']>((sum, key) => sum.concat(linesIn(all.get(key) ?? null).lines), []);
    return { ...decode(id, null, lines, known), slices: [] };
  }

  const keysOf = (id: string, at: number, slices: readonly Slice[]) => [headKey(id, at), ...slices.map(({ name }) => partKey(id, name))];

  // --- Saving ------------------------------------------------------------------

  async function save(): Promise<void> {
    asked = false;
    if (mode !== 'ready' || !latest) return;
    const mine = turn;
    const state = latest;
    const pieces = split(state);
    const failed: CollectionId[] = [];
    let full = false;
    let stuck = false;

    for (const [id, piece] of pieces) {
      const before = kept.get(id);
      if (before?.piece === null) {
        // The first time after reading: what is in memory is what was read.
        before.piece = piece;
        before.slices = settle(before.slices, piece);
      }
      if (samePiece(before?.piece ?? undefined, piece)) continue;
      const at = ++gen;
      const { head, parts, slices } = encode(id, version, piece, before?.slices ?? [], (n) => `${at}-${n}`);
      const fresh = [...parts.map(([name, text]): [string, string] => [partKey(id, name), text]), [headKey(id, at), head] as [string, string]];
      try {
        for (const [key, text] of fresh) {
          if (turn !== mine) return;
          await port.write(key, text);
          moving?.set(key, text);
        }
      } catch (error) {
        failed.push(id);
        full ||= isFull(error);
        fresh.forEach(([key]) => moving?.delete(key));
        // Nothing points to these, and the room is wanted.
        await port.remove(fresh.map(([key]) => key)).catch(() => fresh.forEach(([key]) => spent.add(key)));
        continue;
      }
      if (before) {
        const still = new Set(slices.map(({ name }) => name));
        for (const key of [headKey(id, before.gen), ...before.slices.filter(({ name }) => !still.has(name)).map(({ name }) => partKey(id, name))]) spent.add(key);
      }
      kept.set(id, { piece, gen: at, slices });
      pending.add(id);
    }
    if (turn !== mine) return;

    for (const [id, { piece, gen: at, slices }] of kept) {
      if (pieces.has(id)) continue;
      kept.delete(id);
      if (piece === null) {
        // Read, but not something that can be shown. It is not thrown away on that account.
        aside.push({ id, title: 'A list', got: 0, had: null, keys: keysOf(id, at, slices) });
        continue;
      }
      keysOf(id, at, slices).forEach((key) => spent.add(key));
      drop(id);
    }

    // The old single key counts until every list has left it.
    if (failed.length === 0 || !moving) {
      const text = JSON.stringify(indexOf(state));
      try {
        if (text !== indexText) {
          await port.write(INDEX_KEY, text);
          indexText = text;
          moving?.set(INDEX_KEY, text);
        }
        if (moving) await arrived(moving);
        pending.clear();
      } catch (error) {
        full ||= isFull(error);
        failed.push(...pending);
        stuck = true;
      }
    }
    if (turn !== mine) return;
    stuck ||= failed.length > 0;
    if (!stuck && spent.size > 0) {
      const going = [...spent];
      await port.remove(going).then(() => going.forEach((key) => spent.delete(key)), () => {});
    }
    unsaved = stuck ? { ids: [...new Set(failed)], full } : null;
    report();
  }

  /** After moving out of the old key: is it all really there? Only then does the old one go. */
  async function arrived(proof: Map<string, string>) {
    const back = await readAll([...proof.keys()], false);
    for (const [key, text] of proof) {
      if (back.get(key) === text) continue;
      // Write it all again next time. The old key has it still.
      kept.clear();
      indexText = '';
      await port.remove([INDEX_KEY]);
      throw new Error('Not everything arrived');
    }
    moving = null;
    spent.add(LEGACY_KEY);
  }

  const drop = (id: CollectionId | null) => {
    for (const one of aside) if (one.id === id) one.keys.forEach((key) => spent.add(key));
    aside = aside.filter((one) => one.id !== id);
  };

  function indexOf({ order, removed, lists, samples, meta }: Saved): Index {
    // Always in the same order, so that an index that says the same is not written again.
    const rows = [...kept].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, { gen: at }]): [string, IndexRow] => {
      const { title, formId } = lists[id] ?? samples[id] ?? {};
      return [id, { g: at, ...(title && { t: title }), ...(formId && { f: formId }), ...(meta[id]?.origin === 'sample' && { s: 1 as const }) }];
    });
    return { v: version, gen, order, removed, lists: Object.fromEntries(rows), aside };
  }

  const ask = () => {
    if (!asked) {
      asked = true;
      void next(save);
    }
    return tail;
  };

  return {
    /** Everything that was saved, or null if there is nothing. Resolves with null too if storage will not answer: see `Report.unread`. */
    load: (anyway = false): Promise<{ state: Partial<Saved>; version: number } | null> =>
      next(async () => {
        try {
          const state = await read(anyway);
          return state && { state, version };
        } catch {
          mode = 'unread';
          report();
          return null;
        }
      }),

    /** Save this soon. Of several in a row only the last is written, and only what is different in it. */
    save(state: Saved): void {
      if (mode !== 'ready') return;
      latest = state;
      void ask();
    },

    /** Everything written that has been asked for, and anything that failed tried again. */
    async flush(): Promise<void> {
      if (mode === 'ready' && latest && (asked || unsaved)) await ask();
      else await tail;
    },

    /** Forget all of it, here and on the device. Nothing is written again until something changes. */
    erase(): Promise<void> {
      turn++;
      latest = null;
      mode = 'ready';
      return next(async () => {
        kept = new Map();
        indexText = '';
        aside = [];
        spent = new Set();
        moving = null;
        pending = new Set();
        unsaved = null;
        await port.clear();
        report();
      });
    },

    /** The person is content with what could be read, so what could not can go. */
    async accept(id: CollectionId | null): Promise<void> {
      drop(id);
      report();
      await ask();
    },

    /** The damaged originals, as text, for the copy of everything. */
    asideText: () => next(async () => [...(await readAll(aside.flatMap(({ keys }) => keys), true)).values()]),

    /** Which of these words are anywhere in what is saved. Rejects if that cannot be told. */
    mentioned: (words: readonly string[]): Promise<string[]> =>
      next(async () => {
        if (mode !== 'ready' || aside.length > 0) throw new Error('Not everything could be read');
        const texts = await readAll((await port.keys()).filter((key) => key !== INDEX_KEY), false);
        return words.filter((word) => [...texts.values()].some((text) => text.includes(word)));
      }),
  };
}
