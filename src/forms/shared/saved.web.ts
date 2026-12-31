import { Image } from 'react-native';

import { BASELINE } from './baseline';
import type { Picture } from './picture';
import type { Saved } from './saved';
import { painting } from './turns';

/**
 * In a browser a form's artwork is painted by Skia each time the page is
 * loaded, which was most of the wait for a list to appear (the hob: 17 seconds
 * on a slow processor). A painted sheet is the same every time, so it is kept
 * on the device, in the browser's own database for this site, and shown from
 * there the next time.
 *
 * What is kept is drawn from the person's lists (a tape has a title written on
 * it), so it is treated as theirs:
 *  - it is in this browser only, beside the lists themselves, and goes nowhere;
 *  - "clear this device" and deleting the account empty it (`StartUp.tsx`), and
 *    so does taking anything off a list or deleting a list, since there is no
 *    telling which pictures showed it;
 *  - one is used for two weeks at most and then painted again, in case a form's
 *    drawing changes with the calendar in a way its name does not say; anything
 *    not shown for sixty days goes, and the least recently shown go first when
 *    there is more than `MOST`;
 *  - a new version of the app starts again from nothing, because the drawing
 *    may have changed. A development build keeps nothing for the same reason.
 *
 * The name of a sheet already has in it everything that changes its drawing
 * (`sheets.ts`), so the name is all that is needed to find it again.
 */
const DATABASE = 'bucket-list-artwork';
const PICTURES = 'pictures';
const ABOUT = 'about';
const BUILD = '\u0000build';
/** How closely a kept picture follows the painted one, from 0 to 1, where it is not kept exactly (`pack`). */
const QUALITY = 0.9;
/** How far a pixel's colour is from that of its square of four before it counts as fine colour (`fineColour`). */
const FAR = 12;
/** And the share of a picture's pixels that must be so for it to be kept exactly. */
const FINE_SHARE = 0.02;
/** Squares looked at in one picture, at most: the page waits while they are. Up to 600,000 pixels is looked at whole. */
const LOOK = 150_000;
/** Bytes of kept pictures, as stored (packed: `pack`). */
const MOST = 20 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 60 * DAY_MS;
const OLD_MS = 14 * DAY_MS;
/** Saved together in one quiet moment, at most: each holds the page for about a third of a millisecond. */
const TOGETHER = 8;
/** And no more pixels than this at once, since they are all unpacked in memory together (but always one). */
const PIXELS = 6_000_000;
/** How long to wait for a quiet moment. A form with something always moving on it (a flame) hardly has any, and each turn would wait this out. */
const QUIET_MS = 200;
/** While something on show is still being painted, how long until looking again. */
const LOOK_AGAIN_MS = 200;
/** And how long to go on looking before saving anyway: something that never finishes (a list closed mid-paint) must not stop saving for good. */
const GIVE_UP_MS = 10_000;
/** Pictures waiting to be saved, at most. Past this the oldest is let go: it is simply painted again next visit. */
const MOST_WAITING = 400;

interface About {
  /** Bytes as stored. */
  bytes: number;
  width: number;
  height: number;
  usedAt: number;
  madeAt: number;
}

/** Which export this is: the name of its first script, which changes whenever anything in it does. */
function buildId(): string | null {
  if (__DEV__ || typeof document === 'undefined' || typeof indexedDB === 'undefined') return null;
  for (const script of Array.from(document.scripts)) {
    const hash = /\/index-([0-9a-f]{16,})\.js$/.exec(script.src)?.[1];
    if (hash) return hash;
  }
  return null;
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
const finished = (work: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    work.oncomplete = () => resolve();
    work.onerror = () => reject(work.error);
    work.onabort = () => reject(work.error);
  });

interface Open {
  database: IDBDatabase;
  /** What is kept, by name. Kept in memory so that asking for one that is not there costs nothing. */
  about: Map<string, About>;
}
let opening: Promise<Open | null> | null = null;
/** The last try at opening it failed, so whatever an earlier visit kept may still be there. */
let shut = false;

function open(): Promise<Open | null> {
  opening ??= (async (): Promise<Open | null> => {
    shut = false;
    const build = buildId();
    if (!build) return null;
    const asked = indexedDB.open(DATABASE, 1);
    asked.onupgradeneeded = () => {
      asked.result.createObjectStore(PICTURES);
      asked.result.createObjectStore(ABOUT);
    };
    const database = await done(asked);
    const read = database.transaction([ABOUT, PICTURES], 'readwrite');
    const notes = read.objectStore(ABOUT);
    if ((await done(notes.get(BUILD))) !== build) {
      // Another version of the app painted these.
      notes.clear();
      read.objectStore(PICTURES).clear();
      notes.put(build, BUILD);
      await finished(read);
      return { database, about: new Map() };
    }
    const [names, values] = await Promise.all([done(notes.getAllKeys()), done(notes.getAll())]);
    const about = new Map<string, About>();
    const now = Date.now();
    names.forEach((name, at) => {
      if (name === BUILD) return;
      const one = values[at] as About;
      if (now - one.usedAt > STALE_MS || !(now - one.madeAt < OLD_MS)) {
        notes.delete(name);
        read.objectStore(PICTURES).delete(name);
      } else about.set(String(name), one);
    });
    await finished(read);
    return { database, about };
  })().catch(() => {
    shut = true;
    return null;
  });
  return opening;
}

/** Names shown since they were last written down as used. */
const shown = new Set<string>();
const waiting: { key: string; picture: Picture }[] = [];
let booked = false;
/** Goes up each time everything is thrown away: what was being saved just then must not be written after it. */
let cleared = 0;

/** When a save was first put off for painting, until a turn runs. */
let putOffAt: number | null = null;

/** Not while what is on show is being painted (that comes first, and saving would take processor time from it), unless that has gone on for `GIVE_UP_MS`. */
function whenQuiet(work: () => void) {
  const look = () => {
    if (painting() && Date.now() - (putOffAt ??= Date.now()) < GIVE_UP_MS) {
      setTimeout(() => whenQuiet(work), LOOK_AGAIN_MS);
      return;
    }
    putOffAt = null;
    work();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(look, { timeout: QUIET_MS });
  else setTimeout(look, 1500);
}

function book() {
  if (booked || (waiting.length === 0 && shown.size === 0)) return;
  booked = true;
  whenQuiet(() => {
    void tidy().finally(() => {
      booked = false;
      book();
    });
  });
}

/** The next few to save. */
function nextFew(kept: Map<string, About>): { key: string; picture: Picture }[] {
  const few: { key: string; picture: Picture }[] = [];
  let pixels = 0;
  while (waiting.length > 0 && few.length < TOGETHER) {
    const { key, picture } = waiting[0];
    const size = (picture.width ?? 0) * (picture.height ?? 0);
    if (few.length > 0 && pixels + size > PIXELS) break;
    waiting.shift();
    if (kept.has(key) || !picture.blob || size === 0) continue;
    few.push({ key, picture });
    pixels += size;
  }
  return few;
}

/**
 * A lossy WebP keeps one colour for each square of four pixels, at any quality,
 * so a thin red rule or a narrow coloured stripe comes back dull or brown.
 * Whether enough of a picture is like that for it to show. A large picture is
 * judged by rows of squares spread evenly down it, each read on its own.
 */
function fineColour(paint: OffscreenCanvasRenderingContext2D, width: number, height: number): boolean {
  const across = width >> 1;
  const down = height >> 1;
  const step = Math.max(1, Math.ceil((across * down) / LOOK));
  const most = across * Math.ceil(down / step) * 4 * FINE_SHARE;
  const red = [0, 0, 0, 0];
  const blue = [0, 0, 0, 0];
  let far = 0;
  for (let row = 0; row < down; row += step) {
    const pixels = paint.getImageData(0, row * 2, width, 2).data;
    for (let x = 0; x + 1 < width; x += 2) {
      for (let n = 0; n < 4; n++) {
        const at = ((n >> 1) * width + x + (n & 1)) * 4;
        const r = pixels[at];
        const g = pixels[at + 1];
        const b = pixels[at + 2];
        const seen = pixels[at + 3] / 255;
        red[n] = (0.5 * r - 0.42 * g - 0.08 * b) * seen;
        blue[n] = (0.5 * b - 0.17 * r - 0.33 * g) * seen;
      }
      const middleRed = (red[0] + red[1] + red[2] + red[3]) / 4;
      const middleBlue = (blue[0] + blue[1] + blue[2] + blue[3]) / 4;
      for (let n = 0; n < 4; n++) if (Math.abs(red[n] - middleRed) + Math.abs(blue[n] - middleBlue) > FAR) far++;
      if (far > most) return true;
    }
  }
  return false;
}

/**
 * Squeezed by the browser: the plain pixels are many times the size.
 *
 * WebP and not PNG, because of where the work is done. Chrome makes a PNG on
 * this thread, a few rows in each idle moment, and a form with something always
 * moving on it leaves it next to none: one picture of the shadow board took
 * over three seconds, and the list was closed with nearly all of them unsaved.
 * It makes a WebP on another thread. Most are lossy, at `QUALITY`: paper,
 * wood and shadows look the same in about a quarter of the room, and see-through
 * edges are kept exactly. One with fine colour in it is lossless (quality 1),
 * where nothing is lost but the last step of a see-through colour (1 in 255). A
 * browser that cannot make a WebP hands back a PNG instead, which is kept just
 * the same, and being larger means fewer lists fit under `MOST`.
 */
async function pack({ blob, width = 0, height = 0 }: Picture): Promise<Blob> {
  const bitmap = await createImageBitmap(blob as Blob);
  const canvas = new OffscreenCanvas(width, height);
  // In ordinary memory: from the graphics card it would have to be read back first, with the page held up.
  const paint = canvas.getContext('2d', { willReadFrequently: true });
  paint?.drawImage(bitmap, 0, 0);
  bitmap.close();
  const exact = !!paint && fineColour(paint, width, height);
  return canvas.convertToBlob({ type: 'image/webp', quality: exact ? 1 : QUALITY });
}

/** A few pictures written, or the last-shown times noted, at a time. */
async function tidy(): Promise<void> {
  const store = await open();
  if (!store) {
    waiting.length = 0;
    shown.clear();
    return;
  }
  const { database, about } = store;
  if (waiting.length === 0) {
    const names = [...shown];
    shown.clear();
    try {
      const write = database.transaction(ABOUT, 'readwrite');
      for (const name of names) {
        const one = about.get(name);
        if (one) write.objectStore(ABOUT).put(one, name);
      }
      await finished(write);
    } catch {
      // As for a failed write below: forgotten here, and painted again next time.
      for (const name of names) about.delete(name);
    }
    return;
  }
  const few = nextFew(about);
  const began = cleared;
  // One that cannot be packed must not lose the others.
  const packed = await Promise.all(few.map(({ picture }) => pack(picture).catch(() => null)));
  if (cleared !== began || !packed.some(Boolean)) return;
  try {
    const write = database.transaction([ABOUT, PICTURES], 'readwrite');
    few.forEach(({ key, picture: { width = 0, height = 0 } }, at) => {
      const file = packed[at];
      if (!file) return;
      const one: About = { bytes: file.size, width, height, usedAt: Date.now(), madeAt: Date.now() };
      write.objectStore(PICTURES).put(file, key);
      write.objectStore(ABOUT).put(one, key);
      about.set(key, one);
    });
    // Too many: the ones longest unseen go.
    let total = 0;
    for (const { bytes } of about.values()) total += bytes;
    if (total > MOST) {
      for (const [name, { bytes }] of [...about].sort((a, b) => a[1].usedAt - b[1].usedAt)) {
        if (total <= MOST * 0.8) break;
        write.objectStore(PICTURES).delete(name);
        write.objectStore(ABOUT).delete(name);
        about.delete(name);
        total -= bytes;
      }
    }
    await finished(write);
  } catch {
    // No room, or a private window: they are painted again next time, as before.
    for (const { key } of few) about.delete(key);
  }
}

export const saved: Saved | null =
  BASELINE || typeof indexedDB === 'undefined'
    ? null
    : {
        async find(key) {
          try {
            const store = await open();
            const one = store?.about.get(key);
            if (!store || !one) return null;
            const blob = (await done(store.database.transaction(PICTURES).objectStore(PICTURES).get(key))) as Blob | undefined;
            if (!blob) {
              store.about.delete(key);
              return null;
            }
            one.usedAt = Date.now();
            shown.add(key);
            book();
            const uri = URL.createObjectURL(blob);
            const ready = Image.prefetch(uri).catch(() => {});
            return {
              uri,
              bytes: one.width * one.height * 4,
              ready,
              // Not while that load is under way (see `picture.web.ts`).
              free: () => void ready.then(() => URL.revokeObjectURL(uri)),
            };
          } catch {
            return null;
          }
        },
        put(key, picture) {
          if (!picture.blob) return;
          waiting.push({ key, picture });
          if (waiting.length > MOST_WAITING) waiting.shift();
          book();
        },
      };

/** Rejects when they may still be there: clearing the device must not say it is done when it is not. */
export async function forgetSaved(): Promise<void> {
  cleared++;
  waiting.length = 0;
  shown.clear();
  // One more try at a database that would not open before.
  if (shut) opening = null;
  const store = await open();
  if (!store) {
    if (shut) throw new Error('The kept pictures could not be cleared');
    return;
  }
  store.about.clear();
  const write = store.database.transaction([ABOUT, PICTURES], 'readwrite');
  const build = await done(write.objectStore(ABOUT).get(BUILD));
  write.objectStore(ABOUT).clear();
  write.objectStore(PICTURES).clear();
  if (build !== undefined) write.objectStore(ABOUT).put(build, BUILD);
  await finished(write);
}
