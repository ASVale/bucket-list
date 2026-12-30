import { Skia, type SkCanvas, type SkMatrix, type SkPath, type SkPicture, type SkRect } from '@shopify/react-native-skia';

/**
 * A drawing recorded as several pictures, one after the other, that together
 * are the drawing: played in order onto the same surface they give the same
 * pixels as one picture would.
 *
 * It is for the graphics card. The first time a card meets a kind of gradient,
 * blur or lettering it builds a small program for it, with the page held up
 * until it has, and that (not the number of pixels) is nearly all a sheet costs
 * there: of two cassette fronts the same size, the first took 170 ms and the
 * third 9. A sheet played whole meets all its kinds in one go; played a part at
 * a time, the page can answer a touch in between.
 *
 * A new part starts where the last one stood: every `save` still open is made
 * again, with the moves, turns and clips that were made inside it, in the order
 * they were made. The one thing that cannot be carried over is a layer
 * (`saveLayer`), which is only put down when it is closed, so nothing is cut
 * while one is open.
 */
const FIRST = 3;
const SAVES = new Set(['save', 'saveLayer']);
const PLACES = new Set(['translate', 'scale', 'rotate', 'skew', 'concat', 'clipPath', 'clipRect', 'clipRRect']);

type Call = (...args: unknown[]) => unknown;
/** A `save` that is still open, and how the canvas has been placed and clipped since it was made. */
interface Level {
  layer: boolean;
  placed: [name: string, args: unknown[]][];
}

export function recordInParts(bounds: SkRect, setUp: (canvas: SkCanvas) => void, draw: (canvas: SkCanvas) => void): SkPicture[] {
  const parts: SkPicture[] = [];
  /** Clip shapes are copied: the drawing may change or give back its own before they are wanted again. */
  const copies: SkPath[] = [];
  let recorder = Skia.PictureRecorder();
  let real = recorder.beginRecording(bounds);
  setUp(real);
  let levels: Level[] = [{ layer: false, placed: [] }];
  let drawn = 0;
  const on = (name: string, args: unknown[]) => (real as unknown as Record<string, Call>)[name](...args);
  const cut = () => {
    parts.push(recorder.finishRecordingAsPicture());
    recorder.dispose();
    recorder = Skia.PictureRecorder();
    real = recorder.beginRecording(bounds);
    setUp(real);
    levels.forEach(({ placed }, depth) => {
      if (depth > 0) real.save();
      placed.forEach(([name, args]) => on(name, args));
    });
    drawn = 0;
  };
  /** What is handed over to be remembered, as it is now. */
  const kept = (name: string, args: unknown[]): unknown[] => {
    if (name === 'clipPath') {
      const copy = (args[0] as SkPath).copy();
      copies.push(copy);
      return [copy, ...args.slice(1)];
    }
    if (name === 'concat' && !Array.isArray(args[0])) return [(args[0] as SkMatrix).get()];
    return args;
  };
  const calls = new Map<string, Call>();
  const call = (name: string): Call => (...args) => {
    const draws = name.startsWith('draw') || name === 'clear';
    // Finer at the start, where a sheet meets most of its kinds, and coarser as it goes on.
    if ((draws || SAVES.has(name)) && drawn >= FIRST + parts.length && !levels.some(({ layer }) => layer)) cut();
    const answer = on(name, args);
    if (draws) drawn += 1;
    else if (SAVES.has(name)) levels.push({ layer: name === 'saveLayer', placed: [] });
    else if (name === 'restore') levels = levels.slice(0, Math.max(1, levels.length - 1));
    else if (name === 'restoreToCount') levels = levels.slice(0, Math.max(1, Math.min(levels.length, args[0] as number)));
    else if (PLACES.has(name)) levels[levels.length - 1].placed.push([name, kept(name, args)]);
    return answer;
  };
  // Whatever the drawing asks of its canvas goes to the one being recorded on now.
  const canvas = new Proxy({} as SkCanvas, {
    get: (_, name) => {
      const value: unknown = Reflect.get(real, name);
      if (typeof name !== 'string' || typeof value !== 'function') return value;
      let made = calls.get(name);
      if (!made) calls.set(name, (made = call(name)));
      return made;
    },
  });
  try {
    draw(canvas);
    parts.push(recorder.finishRecordingAsPicture());
    return parts;
  } catch (error) {
    parts.forEach((part) => part.dispose());
    throw error;
  } finally {
    recorder.dispose();
    copies.forEach((copy) => copy.dispose());
  }
}
