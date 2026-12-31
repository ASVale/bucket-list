import { ClipOp, Skia, type SkCanvas, type SkPicture, type SkSurface } from '@shopify/react-native-skia';
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { PixelRatio } from 'react-native';

import { baked } from './baked';
import { without } from './baseline';
import { easelFor, type Easel } from './easel';
import { costing, sheetCost } from './moments';
import { GrainWanted } from './noiseTile';
import { recordInParts } from './parts';
import { toPicture, type Picture } from './picture';
import { saved } from './saved';
import { alongside, drop, enqueue, LATER, NOW, now, STEP_MS, type Job } from './turns';

/**
 * Things drawn once by Skia off screen and kept as ordinary pictures, so that a
 * wall of them can hang, swing and fly without a live canvas each (browsers
 * allow about sixteen).
 *
 * Asking for a sheet costs nothing: it is painted when something that shows it
 * is on the page (`SheetImage`), a few rows at a time (`turns.ts`), and until
 * then a flat shape stands in for it. Drawing is recorded once and played back
 * through a window that moves down the sheet in whole pixels, so no join shows
 * between one lot of rows and the next.
 */
export interface StandIn {
  colour: string;
  radius?: number;
  /** A shape of its own, on a drawing this large. */
  shape?: { w: number; h: number; parts: readonly { d: string; stroke?: number; colour?: string }[] };
}

export interface SheetOptions {
  /** Space around the object inside the picture: shadows, glow, rough edges. */
  pad?: number;
  /** Pixels to a point, at most: a screen with fewer of its own needs no more than one over. */
  density?: number;
  /** Fully covered, with nothing to see through. */
  opaque?: boolean;
  /** Lower is painted sooner. 0 backdrops and titles, 1 the things themselves, 2 their shadows. */
  rank?: number;
  /** What to show until it is painted. Nothing, for shadows and lights. */
  stand?: StandIn;
}

export interface Sheet extends Required<Pick<SheetOptions, 'pad'>> {
  readonly key: string;
  readonly w: number;
  readonly h: number;
  readonly stand?: StandIn;
  /** Empty until it is painted. */
  readonly uri: string;
  /** Have it painted, and kept for as long as it is held. Returns the way to let go. */
  hold(rank?: number): () => void;
  listen(listener: () => void): () => void;
}

/** What may be kept that nothing is showing. The longest unused go first. */
export const ROOM = 96 * 1024 * 1024;
/** Pixels in the first few rows, before it is known how long they take. */
const TRY = 24_000;
const MOST_TURNS = 40;

/** How many parts of a sheet the graphics card is given before the page takes a turn (`parts.ts`). */
let stride = 1;

const sheets = new Map<string, Painting>();
let kept = 0;

class Painting implements Sheet, Job {
  uri = '';
  rank: number;
  readonly pad: number;
  readonly stand?: StandIn;
  private picture: Picture | null = null;
  private holders = 0;
  private listeners = new Set<() => void>();
  /** The drawing is in `parts` (one, unless the graphics card is painting it: `parts.ts`), and `at` is the next of them. */
  private under: { surface: SkSurface; parts: SkPicture[]; at: number; wide: number; tall: number; y: number; rows: number; easel: Easel | null } | null = null;
  /** The graphics card let it down once: it is painted the slow way. */
  private slow = false;
  /** Whether one kept from last time, or made with the app, has been looked for, and is being. */
  private looked = false;
  private looking = false;
  /** Grain its drawing needs, being made. */
  private grain: GrainWanted | null = null;
  private failed = false;
  /** For the measuring kit (`moments.ts`). */
  private spent = { record: 0, paint: 0, pack: 0, longest: 0 };

  constructor(
    readonly key: string,
    readonly w: number,
    readonly h: number,
    private readonly draw: (canvas: SkCanvas) => void,
    private readonly options: SheetOptions & { density: number },
  ) {
    this.pad = options.pad ?? 0;
    this.stand = options.stand;
    this.rank = options.rank ?? 1;
  }

  hold(rank = this.options.rank ?? 1) {
    // Back at the end of the queue of what to throw away.
    sheets.delete(this.key);
    sheets.set(this.key, this);
    this.rank = this.holders > 0 ? Math.min(this.rank, rank) : rank;
    this.holders++;
    if (!this.picture && !this.failed) this.want();
    let holding = true;
    return () => {
      if (!holding) return;
      holding = false;
      this.holders--;
      // Not begun, and nobody wants it now. One that is begun is finished.
      if (this.holders === 0 && !this.under && !this.picture) {
        drop(this);
        if (sheets.get(this.key) === this) sheets.delete(this.key);
      }
      tidy();
    };
  }

  /** Have it painted, unless it was kept from last time (`saved.ts`) or painted when the app was built (`baked.ts`). */
  private want() {
    if ((!saved && !baked) || this.looked) return enqueue(this);
    if (this.looking) return;
    this.looking = true;
    const look = find(this.key).then((found) => {
      this.looking = false;
      this.looked = true;
      if (this.picture || this.failed) return found?.free();
      // Let go of while it was being looked for, and nobody has asked since: look again if anybody does.
      if (this.holders === 0) {
        this.looked = false;
        return found?.free();
      }
      if (found) this.keep(found, false);
      else enqueue(this);
    });
    // One made ahead of time is not on show, so nobody is waiting for it.
    if (this.rank < LATER) void alongside(look);
  }

  listen = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  step(): boolean {
    if (this.picture || this.failed) return true;
    try {
      if (this.grain) {
        if (this.grain.step()) this.grain = null;
        return false;
      }
      if (!this.under) {
        const at = now();
        this.under = this.begin();
        this.spent.record = now() - at;
      }
      const { surface, parts, wide, tall, y, easel } = this.under;
      if (easel) {
        // The card is given a turn to get on with the last of it: asking for the
        // pixels at once would hold the page up until it had finished.
        if (this.under.at >= parts.length) return this.readBack();
        const began = now();
        const canvas = surface.getCanvas();
        const upTo = Math.min(parts.length, this.under.at + stride);
        while (this.under.at < upTo) canvas.drawPicture(parts[this.under.at++]);
        surface.flush();
        const took = now() - began;
        this.timed(took);
        // One part at a time while the card is meeting new kinds of drawing, and more
        // and more of them together once it is only painting what it knows.
        if (took > STEP_MS) stride = 1;
        else if (took < STEP_MS / 3) stride = Math.min(64, stride * 2);
        return false;
      }
      const [drawing] = parts;
      const rows = Math.min(this.under.rows, tall - y);
      const began = now();
      const canvas = surface.getCanvas();
      canvas.save();
      // Whole pixels and no softening: the next few rows start exactly where these end.
      canvas.clipRect(Skia.XYWHRect(0, y, wide, rows), ClipOp.Intersect, false);
      canvas.drawPicture(drawing);
      canvas.restore();
      surface.flush();
      this.under.y = y + rows;
      const took = now() - began;
      this.timed(took);
      const pace = STEP_MS / Math.max(0.5, took);
      // Not too few: each time, some of the work is the same however few there are.
      this.under.rows = Math.max(8, Math.ceil(tall / MOST_TURNS), Math.floor(rows * Math.min(2, pace)));
      if (this.under.y < tall) return false;
      this.finish(surface);
    } catch (error) {
      if (error instanceof GrainWanted) {
        this.grain = error;
        return false;
      }
      this.failed = true;
      this.clear();
      throw error;
    }
    return true;
  }

  private timed(took: number) {
    this.spent.paint += took;
    this.spent.longest = Math.max(this.spent.longest, took);
  }

  /** What the graphics card drew, brought back. False if it was lost on the way: it is then painted the slow way. */
  private readBack(): boolean {
    const at = now();
    const pixels = (this.under?.wide ?? 0) * (this.under?.tall ?? 0);
    const parts = this.under?.parts.length;
    const picture = this.under?.easel?.picture() ?? null;
    this.clear();
    if (costing && picture) sheetCost({ name: this.key, ...this.spent, pack: now() - at, pixels, parts, how: 'card' });
    if (!picture) {
      this.slow = true;
      return false;
    }
    this.keep(picture);
    return true;
  }

  private begin() {
    const { w, h, pad } = this;
    const { density } = this.options;
    const wide = Math.ceil((w + pad * 2) * density);
    const tall = Math.ceil((h + pad * 2) * density);
    // All of it at once where the graphics card can do the work, and otherwise a few rows at a time.
    const easel = wide > 0 && tall > 0 && !this.slow ? easelFor(wide, tall) : null;
    const surface = easel?.surface ?? (wide > 0 && tall > 0 ? Skia.Surface.Make(wide, tall) : null);
    if (!surface) throw new Error(`No room to paint ${this.key}`);
    // What the card hands over need not be empty.
    if (easel) surface.getCanvas().clear(Float32Array.of(0, 0, 0, 0));
    const bounds = Skia.XYWHRect(0, 0, wide, tall);
    const setUp = (canvas: SkCanvas) => {
      canvas.scale(wide / (w + pad * 2), tall / (h + pad * 2));
      canvas.translate(pad, pad);
    };
    const under = { surface, at: 0, wide, tall, y: 0, rows: Math.max(4, Math.ceil(TRY / wide)), easel };
    if (easel && !without('parts')) {
      try {
        return { ...under, parts: recordInParts(bounds, setUp, this.draw) };
      } catch (error) {
        surface.dispose();
        throw error;
      }
    }
    const recorder = Skia.PictureRecorder();
    try {
      const canvas = recorder.beginRecording(bounds);
      setUp(canvas);
      this.draw(canvas);
      return { ...under, parts: [recorder.finishRecordingAsPicture()] };
    } catch (error) {
      surface.dispose();
      throw error;
    } finally {
      recorder.dispose();
    }
  }

  private finish(surface: SkSurface) {
    const image = surface.makeImageSnapshot();
    let picture: Picture;
    try {
      const at = now();
      picture = toPicture(image, this.options.opaque ?? false);
      if (costing) sheetCost({ name: this.key, ...this.spent, pack: now() - at, pixels: image.width() * image.height(), how: 'slow' });
    } finally {
      image.dispose();
      this.clear();
    }
    this.keep(picture);
  }

  private keep(picture: Picture, fresh = true) {
    this.picture = picture;
    if (fresh) saved?.put(this.key, picture);
    kept += picture.bytes;
    const show = () => {
      if (this.picture !== picture) return;
      this.uri = picture.uri;
      this.listeners.forEach((listener) => listener());
    };
    if (picture.ready) void (this.rank < LATER ? alongside(picture.ready) : picture.ready).then(show);
    else show();
    tidy();
  }

  private clear() {
    this.under?.parts.forEach((part) => part.dispose());
    this.under?.surface.dispose();
    this.under = null;
  }

  /** Give the picture back if nothing is showing it. It can be painted again. */
  forget(): boolean {
    if (this.holders > 0 || !this.picture) return false;
    kept -= this.picture.bytes;
    this.picture.free();
    this.picture = null;
    this.uri = '';
    this.looked = false;
    return true;
  }
}

const find = async (key: string): Promise<Picture | null> => (await saved?.find(key)) ?? (await baked?.find(key)) ?? null;

function tidy() {
  if (kept <= ROOM) return;
  for (const [key, sheet] of sheets) {
    if (sheet.forget()) sheets.delete(key);
    if (kept <= ROOM) return;
  }
}

const keyOf = (name: string, density = 2.5) => {
  const most = Math.min(density, Math.ceil(PixelRatio.get()) + 1);
  return { density: most, key: `${name}@${most}` };
};

/** One that has been asked for before: for a drawing that has to wait for something (a photograph) the first time. */
export const knownSheet = (name: string, density?: number): Sheet | undefined => sheets.get(keyOf(name, density).key);

/** The same name is the same sheet, so everything that changes the drawing must be in it. */
export function sheetOf(name: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options: SheetOptions = {}): Sheet {
  const { key, density } = keyOf(name, options.density);
  const known = sheets.get(key);
  if (known) return known;
  const sheet = new Painting(key, w, h, draw, { ...options, density });
  sheets.set(key, sheet);
  return sheet;
}

/** Have it painted, and hear when it is. `rank` puts it elsewhere in the queue than it asked for. */
export function useSheet(sheet: Sheet, rank?: number): string {
  useLayoutEffect(() => sheet.hold(rank), [sheet, rank]);
  const read = () => sheet.uri;
  return useSyncExternalStore(sheet.listen, read, read);
}

/**
 * Have these painted while there is nothing better to do, so that they are there
 * when they are wanted. Returns the way to stop, for when something starts to move.
 */
export const paintAhead = (wanted: readonly Sheet[]) => holdAll(wanted, LATER);

/**
 * Have these painted before anything else: something has just been picked up or
 * struck, and is about to move or be looked at. Returns the way to let go.
 */
export const paintFirst = (wanted: readonly Sheet[]) => holdAll(wanted, NOW);

function holdAll(wanted: readonly Sheet[], rank: number): () => void {
  const letGo = wanted.map((sheet) => sheet.hold(rank));
  return () => letGo.forEach((done) => done());
}
