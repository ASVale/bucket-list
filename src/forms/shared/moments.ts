/**
 * Moments the measuring kit looks for (`scripts/perf`): the browser's own User
 * Timing marks, kept in the page and sent nowhere. They say what the app has
 * just done (a form is in, the painting is finished), never anything about the
 * person or what is on their lists. Only the latest of each is kept.
 *
 * They are made only in an export built for measuring (`EXPO_PUBLIC_PERF_PAGES=1`,
 * which `scripts/perf/export.mjs` sets). Expo puts the value in place of the
 * words, so in anything shipped, in development and under test `moment` does
 * nothing at all.
 */
const MEASURING = process.env.EXPO_PUBLIC_PERF_PAGES === '1';

export type Moment =
  /** A form's code and fonts are in and it has been drawn for the first time. */
  | 'form-in'
  /** Something on show is waiting to be painted (`turns.ts`), and all of it has been. */
  | 'paint-busy'
  | 'paint-idle'
  /** A tick has been written down. */
  | 'ticked'
  /** A sheet has been drawn. */
  | 'sheet-in'
  /** The plain list on the back of a form has been drawn. */
  | 'back-in';

/**
 * Each of these is asked for by itself: a phone, a browser and a test runner
 * do not all have the same ones. Where one is missing, nothing is marked.
 */
const clock = typeof performance === 'undefined' ? null : performance;
const canMark = typeof clock?.mark === 'function';
const canClear = typeof clock?.clearMarks === 'function';

export function moment(name: Moment): void {
  // Without a way to take the last one away they would pile up, so none is made.
  if (!MEASURING || !clock || !canMark || !canClear) return;
  const mark = `bl:${name}`;
  try {
    clock.clearMarks(mark);
    clock.mark(mark);
  } catch {
    // Measuring must never be what breaks a screen.
  }
}

/** What one painted sheet took: its drawing written down, the painting, and the picture made of it. */
export interface SheetCost {
  name: string;
  /** The form's own drawing code. */
  record: number;
  paint: number;
  /** Bringing the pixels back and making a picture of them. */
  pack: number;
  pixels: number;
  /** The longest the page was held in one go while it was painted, and in how many parts that was done. */
  longest?: number;
  parts?: number;
  how: 'card' | 'slow';
}

/**
 * For the measuring kit (`scripts/perf/sheets.mjs`): which sheets a list had
 * painted and what each cost, kept in the page and nowhere else. A sheet's name
 * can have a title in it, so like the marks above this is only ever in a build
 * made to be measured, with the example lists.
 */
export function sheetCost(cost: SheetCost): void {
  if (!MEASURING) return;
  const kept = globalThis as { __blSheets?: SheetCost[] };
  (kept.__blSheets ??= []).push(cost);
}

/** Whether costs are being kept, so that nothing is timed when they are not. */
export const costing = MEASURING;
