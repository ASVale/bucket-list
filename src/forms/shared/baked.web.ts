import { Image } from 'react-native';

import type { Baked } from './baked';
import { without } from './baseline';

/**
 * Painting a form's artwork for the first time takes seconds, most of it the
 * graphics card building programs with the page held up. So the sheets each
 * example list opens with are painted once, after the app is built, by the
 * built app itself in a browser (`scripts/bake`), and put beside it. Here they
 * are fetched and handed over by the same names (`sheets.ts`).
 *
 * They are in packs: one for what a form paints the same on every phone, one
 * for each width of phone, a small one for each height it comes in, and one for
 * the phone drawn in the style picker on a computer. A pack is fetched whole, because the list on
 * show is the person's own, and asking for pictures one by one would say what
 * is on it. Nor can anything of anybody's be in one: they are made from the
 * example lists, in an empty browser.
 *
 * A picture of an old drawing cannot be shown. The packs are named in the page
 * the app is served with (`index.html`), by a hash of what is in them, and only
 * painting that very build writes them there: another build has none until it
 * is baked, and paints everything itself as before. So is any sheet painted
 * that is not in a pack, and all of them if a pack does not come.
 */
const FOLDER = `${process.env.EXPO_BASE_URL ?? ''}/baked/`;
/** With nothing more arriving for this long, what is missing is painted instead. */
const STALL_MS = 4000;

/** What the bake writes into the page: form → pack (`all`, `393`, `393x852`, `picker`) → file. */
type Shelf = Record<string, Record<string, string> | undefined>;
/** The head of a pack, after its own length in four bytes. The pictures follow in this order. */
type Head = [name: string, bytes: number, width: number, height: number][];

interface Entry {
  width: number;
  height: number;
  /** Null if the pack stopped short of it. */
  file: Promise<Blob | null>;
}
type Pack = Map<string, Entry>;

/** Read a pack as it arrives, so that the first sheets in it are shown before the last are here. */
function unpack(name: string): Promise<Pack> {
  return new Promise((opened) => {
    const waiting: { end: number; from: number; give: (file: Blob | null) => void }[] = [];
    const stop = new AbortController();
    let watch = setTimeout(() => stop.abort(), STALL_MS);
    let bytes = new Uint8Array(1 << 16);
    let got = 0;
    let body = -1;
    const take = (some: Uint8Array) => {
      if (got + some.length > bytes.length) {
        const more = new Uint8Array(Math.max(got + some.length, bytes.length * 2));
        more.set(bytes.subarray(0, got));
        bytes = more;
      }
      bytes.set(some, got);
      got += some.length;
      if (body < 0) {
        if (got < 4) return;
        const from = 4 + new DataView(bytes.buffer).getUint32(0, true);
        if (got < from) return;
        const pack: Pack = new Map();
        let end = (body = from);
        for (const [key, size, width, height] of JSON.parse(new TextDecoder().decode(bytes.subarray(4, from))) as Head) {
          const start = end;
          end += size;
          pack.set(key, { width, height, file: new Promise((give) => waiting.push({ from: start, end: start + size, give })) });
        }
        opened(pack);
      }
      while (waiting.length > 0 && waiting[0].end <= got) {
        const { from, end, give } = waiting.shift()!;
        give(new Blob([bytes.slice(from, end)], { type: 'image/webp' }));
      }
    };
    void (async () => {
      // Its name changes when anything in it does, so a copy the browser has kept is the right one.
      const answer = await fetch(FOLDER + name, { cache: 'force-cache', signal: stop.signal });
      if (!answer.ok || !answer.body) throw new Error(`${name}: ${answer.status}`);
      const reader = answer.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        clearTimeout(watch);
        if (done) return;
        watch = setTimeout(() => stop.abort(), STALL_MS);
        take(value);
      }
    })()
      .catch(() => clearTimeout(watch))
      // Whatever has not come by now is not coming.
      .finally(() => {
        opened(new Map());
        waiting.forEach(({ give }) => give(null));
      });
  });
}

const packs = new Map<string, Promise<Pack>>();
/** How wide the phones drawn by style pickers on show are. */
const drawnPhones: number[] = [];

function packsFor(form: string): Promise<Pack>[] {
  const files = (globalThis as { __baked?: Shelf }).__baked?.[form];
  if (!files) return [];
  const { innerWidth: wide, innerHeight: tall } = window;
  const names = [files[wide], files[`${wide}x${tall}`], ...drawnPhones.flatMap((width) => [files[width], files.picker]), files.all];
  return [...new Set(names)].filter((name) => name !== undefined).map((name) => {
    let pack = packs.get(name);
    if (!pack) packs.set(name, (pack = unpack(name)));
    return pack;
  });
}

/**
 * The name a sheet has in a pack. They are painted on a phone's screen, and one
 * with fewer pixels asks for the same sheet at a lower density (`keyOf` in
 * `sheets.ts`): the finer picture is the same drawing, and is there already.
 */
function inPack(pack: Pack, key: string): Entry | undefined {
  const exact = pack.get(key);
  if (exact) return exact;
  const at = key.lastIndexOf('@') + 1;
  const finer = FINER.filter((density) => density > Number(key.slice(at)));
  return finer.map((density) => pack.get(key.slice(0, at) + density)).find(Boolean);
}
/** The densities forms ask for above the 2 that a screen with one pixel to a point gets. */
const FINER = [2.5, 3] as const;

export const baked: Baked | null =
  typeof window === 'undefined' || without('baked')
    ? null
    : {
        fetchFor: (form) => void packsFor(form),
        forPicker(width) {
          drawnPhones.push(width);
          return () => void drawnPhones.splice(drawnPhones.indexOf(width), 1);
        },
        async find(key) {
          for (const pack of packsFor(key.slice(0, key.indexOf('/')))) {
            const one = inPack(await pack, key);
            const file = await one?.file;
            if (!one || !file) continue;
            const uri = URL.createObjectURL(file);
            const ready = Image.prefetch(uri).catch(() => {});
            // Not while that load is under way (see `picture.web.ts`).
            const free = () => void ready.then(() => URL.revokeObjectURL(uri));
            return { uri, bytes: one.width * one.height * 4, ready, free };
          }
          return null;
        },
      };
