import type { Box } from '@/maps/geo/view';

/**
 * Which names are lettered at a zoom, and where. A chart names a water when
 * the name fits the water: an ocean from the start, a sea as you come nearer,
 * a loch only when you are over it. Waters that have been swum, and those
 * marked to be, are named first and sooner. No name touches another name, or
 * a marker, or runs off the land into the sea: where there is no room the
 * lesser name waits until the chart is brought closer. Its marker stays.
 */
export type NameState = 'swum' | 'next' | 'short' | 'dry';
export type NameFace = 'ocean' | 'sea' | 'small';

export interface NameWant {
  id: string;
  title: string;
  kind: string;
  x: number;
  y: number;
  box: Box;
  /** On the land: named underneath, not across. */
  inland: boolean;
  /** Nothing but a marker: named beside it. */
  speck: boolean;
  state: NameState;
  /** Under a swum water's name: "5 SEP 2026". */
  date?: string;
  area: number;
  selected: boolean;
}

/** A marker standing on the chart. */
export interface NameMark {
  id: string;
  x: number;
  y: number;
  state: NameState;
  selected: boolean;
}

export interface PlacedName {
  id: string;
  lines: string[];
  /** Each line's width, in points on the screen. */
  widths: number[];
  /** The middle of the first line's baseline, on the sheet (it is drawn `RISE` below that). */
  x: number;
  y: number;
  face: NameFace;
  state: NameState;
  /** Lettered on the land under the water or its marker, not across the water itself. */
  beside: boolean;
  date?: string;
  dateWidth: number;
}

export const LINE: Record<NameFace, number> = { ocean: 15, sea: 14, small: 12 };
/** How far under its place a name's first baseline is drawn, and its date's under its last. */
export const RISE = 4;
export const DATE_DROP = 12.5;
/** How far a face goes up from its baseline, and down. */
const UP: Record<NameFace, number> = { ocean: 8.5, sea: 10.5, small: 9.5 };
const DOWN = 3.5;
/** The room kept between one piece of lettering and the next, and between lettering and a marker. */
const GAP_X = 5;
const GAP_Y = 2.5;
const OFF = 3.5;

/** How far a marker reaches from its middle. */
export const reachOf = (mark: { state: NameState; selected: boolean }) =>
  mark.selected ? 16 : mark.state === 'next' ? 12.5 : mark.state === 'short' ? 9.5 : mark.state === 'swum' ? 7.5 : 6.5;

/** "ATLANTIC OCEAN" as a chart letters an ocean: spaced out. */
const spaced = (name: string) => name.toUpperCase().split(' ').map((word) => word.split('').join(' ')).join('   ');

export const faceOf = (kind: string, area: number): NameFace => (kind === 'ocean' ? 'ocean' : kind === 'sea' || area >= 250000 ? 'sea' : 'small');

/** A name on two lines, broken as near the middle as its words allow. */
function broken(title: string): [string, string] | null {
  const words = title.split(' ');
  if (words.length < 2) return null;
  let best = 1;
  let least = Infinity;
  for (let at = 1; at < words.length; at++) {
    const lop = Math.abs(words.slice(0, at).join(' ').length - words.slice(at).join(' ').length);
    if (lop < least) {
      least = lop;
      best = at;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/** A piece of the screen that is spoken for, in points at the zoom being lettered. */
interface Held {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function placeNames(
  wants: readonly NameWant[],
  zoom: number,
  measure: (text: string, face: NameFace, state: NameState) => number,
  measureDate: (text: string) => number,
  /** The part of the sheet worth lettering: what is on the screen and a little round it. */
  within: Box | null,
  /** Markers standing on the chart, which names keep off. */
  marks: readonly NameMark[] = [],
  most = 90,
  /** Whether a point of the sheet is dry land: a name set on the land stays on it. */
  onLand?: (x: number, y: number) => boolean,
): PlacedName[] {
  const rank = (want: NameWant) => (want.selected ? 0 : want.state === 'swum' ? 1 : want.state === 'next' ? 2 : want.state === 'short' ? 3 : 4);
  const order = [...wants].sort((a, b) => rank(a) - rank(b) || b.area - a.area);
  const taken: Held[] = [];
  const markOf = new Map<string, NameMark>();
  const out: PlacedName[] = [];
  for (const mark of marks) {
    const reach = reachOf(mark);
    markOf.set(mark.id, mark);
    taken.push({ x0: mark.x * zoom - reach, y0: mark.y * zoom - reach, x1: mark.x * zoom + reach, y1: mark.y * zoom + reach });
  }
  const free = (held: Held) => !taken.some((other) => other.x0 < held.x1 + GAP_X && other.x1 > held.x0 - GAP_X && other.y0 < held.y1 + GAP_Y && other.y1 > held.y0 - GAP_Y);

  for (const want of order) {
    if (out.length >= most) break;
    if (within && (want.x < within.x0 || want.x > within.x1 || want.y < within.y0 || want.y > within.y1)) continue;
    const face = faceOf(want.kind, want.area);
    const wide = (want.box.x1 - want.box.x0) * zoom;
    const tall = (want.box.y1 - want.box.y0) * zoom;
    const marked = want.state !== 'dry' || want.selected;
    const write = (text: string) => (face === 'ocean' ? spaced(text) : text);

    let lines = [write(want.title)];
    let widths = lines.map((line) => measure(line, face, want.state));
    const beside = want.inland || want.speck;
    if (beside) {
      // A lake is named under itself once it is more than a speck; one that is marked, sooner.
      const big = Math.max(wide, tall);
      // One that is swum is lettered from the start; one waiting to be, from a little nearer; a bare one once it has some size.
      if (!want.selected && (want.state === 'swum' ? false : marked ? zoom < 3.4 && big < 9 : want.speck ? zoom < 12 : big < 24)) continue;
    } else {
      // Cream lettering is only read on its own water: a swum sea's name has to fit it. One waiting to be swum may run over.
      const room = wide * (want.state === 'swum' ? 1.08 : marked ? 1.5 : 1.12);
      if (widths[0] > room || tall < LINE[face] * 0.9) {
        const two = broken(want.title);
        const twoWidths = two ? two.map((line) => measure(write(line), face, want.state)) : null;
        if (two && twoWidths && Math.max(...twoWidths) <= room && tall >= LINE[face] * 1.8) {
          lines = two.map(write);
          widths = twoWidths;
        } else if (!want.selected) continue;
      }
    }

    // The day it was swum goes under the name where there is room for both: on the land, or in a water big enough.
    const wantsDate = want.state === 'swum' && want.date ? want.date : undefined;
    const wantedWidth = wantsDate ? measureDate(wantsDate) : 0;
    const roomy = beside || (wide * 1.3 >= wantedWidth && tall >= lines.length * LINE[face] + DATE_DROP + 6);
    const dated = roomy ? wantsDate : undefined;
    const dateWidth = dated ? wantedWidth : 0;
    const half = Math.max(...widths, dateWidth) / 2;
    // From the first baseline: how far the lettering goes up, and down to the foot of the last line or the date.
    const up = UP[face];
    const down = (lines.length - 1) * LINE[face] + (dated ? DATE_DROP + 1 : DOWN);
    const heldAt = (x: number, baseline: number): Held => ({ x0: x - half, y0: baseline - up, x1: x + half, y1: baseline + down });

    // Where it might go, on the screen: the middle of the first line, and its baseline.
    const mark = markOf.get(want.id);
    const tries: [number, number][] = [];
    if (!beside && !mark) {
      // Across the water itself.
      tries.push([want.x * zoom, want.y * zoom + RISE - ((lines.length - 1) * LINE[face]) / 2]);
    } else {
      // Round its marker, or round the lake: under it, over it, then to either side.
      const cx = (mark?.x ?? want.x) * zoom;
      const cy = (mark?.y ?? (want.speck ? want.y : (want.box.y0 + want.box.y1) / 2)) * zoom;
      const reachX = mark ? reachOf(mark) : Math.min(wide, 60) / 2 + 2;
      const reachY = mark ? reachOf(mark) : Math.min(tall, 60) / 2 + 2;
      const level = cy + (up - down) / 2;
      tries.push([cx, cy + reachY + OFF + up], [cx, cy - reachY - OFF - down]);
      if (beside) tries.push([cx + reachX + OFF + 2 + half, level], [cx - reachX - OFF - 2 - half, level]);
    }
    // A name set down on the land is not let run off it. One lettered inside its own big lake is on that lake.
    const ashore = (held: Held) => {
      if (!onLand || !beside || want.selected) return true;
      const xs = [held.x0 + 2, (held.x0 + held.x1) / 2, held.x1 - 2];
      const ys = [held.y0 + 2, held.y1 - 2];
      return ys.every((y) => xs.every((x) => {
        const sx = x / zoom;
        const sy = y / zoom;
        const own = !want.speck && sx > want.box.x0 && sx < want.box.x1 && sy > want.box.y0 && sy < want.box.y1;
        return own || onLand(sx, sy);
      }));
    };
    const found = tries.find(([x, baseline]) => {
      const held = heldAt(x, baseline);
      return free(held) && ashore(held);
    });
    if (!found) continue;
    const [x, baseline] = found;
    taken.push(heldAt(x, baseline));
    // Cream is only read on water. A swum sea still so small that it is a bead is lettered in slate beside the
    // bead, as a lake is; so is one so narrow that its name lies half on the land.
    let offWater = !!mark && want.state === 'swum';
    if (!beside && !offWater && want.state === 'swum' && onLand) {
      const held = heldAt(x, baseline);
      const dry = [held.x0 + 2, (held.x0 + held.x1) / 2, held.x1 - 2].flatMap((sx) => [held.y0 + 2, held.y1 - 2].map((sy) => onLand(sx / zoom, sy / zoom)));
      offWater = dry.filter(Boolean).length >= 2;
    }
    out.push({ id: want.id, lines, widths, x: x / zoom, y: (baseline - RISE) / zoom, face, state: want.state, beside: beside || offWater, date: dated, dateWidth });
  }
  return out;
}
