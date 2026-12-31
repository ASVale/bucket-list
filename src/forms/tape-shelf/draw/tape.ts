import { ClipOp, type SkCanvas } from '@shopify/react-native-skia';

import { LATER } from '../../shared/turns';
import type { Look } from '../look';
import { C, lightness, mix } from '../palette';
import { seededFrom } from '../seed';
import { box, glow, ink, path, round, soft, texture, wash } from './brush';
import { drawn, type Sheet } from './drawn';
import { penOf, type Faces } from './faces';
import { labelPaper } from './labels';
import { dry, print, write } from './writing';

/** Where the parts of a spine are, on a tape `w` by `h`. */
export function spineParts(w: number, h: number) {
  const s = h / 44;
  const label = { x: 51 * s, y: 6 * s, w: w - 77 * s, h: 32 * s };
  const tab = { x: 31 * s, y: h - 15 * s, w: 13 * s, h: 11 * s };
  /** Where the sleeve begins: the tape sticks out of it by this much. */
  const poke = 13 * s;
  return { s, label, tab, poke };
}

const SHELLS = [
  { top: '#4A4C52', face: '#1E1F22', foot: '#0A0A0B', light: 0.5 },
  { top: '#5A5550', face: '#282523', foot: '#0E0C0B', light: 0.42 },
  { top: '#50565E', face: '#23282E', foot: '#0B0D10', light: 0.5 },
] as const;

/** Black moulded plastic, spine on: two halves with a seam between, grips at the ends, the place for the label. */
export function spineSheet(w: number, h: number, kind: Look['shell']): Sheet {
  const { s, label, tab } = spineParts(w, h);
  const tone = SHELLS[kind];
  return drawn(`spine-${w}-${h}-${kind}`, w, h, (canvas) => {
    const random = seededFrom(`shell ${kind}`);
    const seam = h * 0.6;
    const c = 2.6 * s;
    // The corners are cut, and the halves do not quite meet at the ends.
    const shape = path(
      `M${c} 0H${w - c}L${w} ${c}V${seam - 0.7}L${w - 1.1} ${seam}L${w} ${seam + 0.7}V${h - c}L${w - c} ${h}H${c}L0 ${h - c}V${seam + 0.7}L1.1 ${seam}L0 ${seam - 0.7}V${c}Z`,
    );
    canvas.save();
    canvas.translate(2, 4);
    canvas.drawPath(shape, soft('#080300', 0.8, 4));
    canvas.restore();
    canvas.drawPath(shape, wash(0, 0, 0, h, [tone.top, mix(tone.top, tone.face, 0.7), tone.face, tone.face, tone.foot], [0, 0.07, 0.2, 0.8, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    const all = { x: 0, y: 0, w, h };
    texture(canvas, all, 'fine', '#FFFFFF', 0.4, 0.5, { seed: 11 + kind });
    // Light falls off along it, away from the window on the left.
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, w, 0, ['#FFFFFF16', '#FFFFFF00', '#00000040'], [0, 0.35, 1]));
    canvas.drawRect(box(0, 0.4 * s, w, 0.9 * s), ink('#FFFFFF', tone.light * 0.75));
    canvas.drawRect(box(0, seam - 0.5 * s, w, 0.9 * s), ink('#000000', 0.7));
    canvas.drawRect(box(0, seam + 0.4 * s, w, 0.5 * s), ink('#FFFFFF', 0.16));
    // Grips.
    const ridges = (from: number, many: number) => {
      for (let at = 0; at < many; at++) {
        const x = from + at * 3.5 * s;
        canvas.drawRect(box(x, 8 * s, 1.5 * s, h - 16 * s), ink('#000000', 0.6));
        canvas.drawRect(box(x + 1.5 * s, 8 * s, 0.7 * s, h - 16 * s), ink('#FFFFFF', 0.24));
      }
    };
    ridges(8 * s, 5);
    ridges(w - 20 * s, 4);
    // The well the label sits in.
    canvas.drawRRect(round(label.x - 1.6 * s, label.y - 1.6 * s, label.w + 3.2 * s, label.h + 3.2 * s, 2.6 * s), ink('#000000', 0.55));
    canvas.drawRRect(round(label.x - 1.6 * s, label.y - 0.6 * s, label.w + 3.2 * s, label.h + 3.2 * s, 2.6 * s), ink('#FFFFFF', 0.17, 0.7 * s));
    // Years of being pushed in and out of a machine.
    for (let at = 0; at < 9; at++) {
      const [x, y] = [random() * w, random() * h];
      const long = 5 + random() * 26;
      canvas.drawLine(x, y, x + long, y + (random() - 0.5) * 2.4, ink('#FFFFFF', 0.05 + random() * 0.12, 0.4 + random() * 0.3));
    }
    canvas.restore();
    // The hole behind the tab.
    canvas.drawRRect(round(tab.x - 1.4 * s, tab.y - 1.4 * s, tab.w + 2.8 * s, tab.h + 2.4 * s, 1.2 * s), ink('#000000', 0.92));
    canvas.drawRect(box(tab.x - 1.2 * s, tab.y + tab.h + 0.7 * s, tab.w + 2.4 * s, 0.7 * s), ink('#FFFFFF', 0.22));
  }, { pad: 10, density: 3, stand: { colour: tone.face, radius: 2 } });
}

/** The little tab that stops a tape being recorded over once it is gone. */
export function tabSheet(w: number, h: number): Sheet {
  const { s, tab } = spineParts(w, h);
  return drawn(`tab-${h}`, tab.w, tab.h, (canvas) => {
    const [tw, th] = [tab.w, tab.h];
    const shape = path(`M${1 * s} 0H${tw - 1 * s}L${tw} ${1.2 * s}V${th}H0V${1.2 * s}Z`);
    canvas.drawPath(shape, wash(0, 0, 0, th, ['#75777C', '#4C4E53', '#2D2E32']));
    canvas.drawRect(box(0.8 * s, 0.5 * s, tw - 1.6 * s, 0.7 * s), ink('#FFFFFF', 0.45));
    // Thinner where it is meant to go.
    canvas.drawRect(box(0, th - 2.4 * s, tw, 0.8 * s), ink('#000000', 0.6));
    canvas.drawPath(path(`M${tw * 0.32} ${th * 0.36}L${tw * 0.5} ${th * 0.56}L${tw * 0.68} ${th * 0.36}`), ink('#0E0E10', 0.75, 1 * s));
  }, { pad: 2, density: 3, stand: { colour: '#4C4E53' } });
}

export interface Written {
  key: string;
  title: string;
  look: Look;
  /** Not on the pile yet: a plain label, in pencil. */
  quiet?: boolean;
}

/** The label on the spine, with the title written on it. `later` for one still below the foot of the shelf: after all that is on show. */
export function spineLabelSheet(w: number, h: number, what: Written, faces: Faces, writes: boolean, later = false): Sheet {
  const { s, label } = spineParts(w, h);
  const { look, title, quiet = false } = what;
  const name = ['label', what.key, title, look.label, look.accent, look.length, look.hand, quiet, writes, label.w, label.h].join('/');
  return drawn(name, label.w, label.h, (canvas) => {
    const random = seededFrom(`label ${what.key}`);
    const seed = Math.floor(random() * 90);
    canvas.rotate((random() - 0.5) * 0.7, label.w / 2, label.h / 2);
    const edge = labelPaper(canvas, look, faces, label.w, label.h, seed, quiet);
    if (writes) {
      // Smaller where the print leaves less of the label to write on.
      const size = Math.min(19.5 * s, (label.h - edge.top - edge.foot) * 0.72);
      const from = edge.left + random() * 5 * s;
      // Short of the length printed at the end.
      const room = label.w - from - edge.right - (quiet ? 0 : 23 * s);
      const middle = edge.top + (label.h - edge.top - edge.foot) / 2;
      const base = middle + (look.hand === 'biro' ? 0.3 : 0.37) * size + (random() - 0.5) * 1.6 * s;
      dry(canvas, { x: 0, y: 0, w: label.w, h: label.h }, look.hand, seed, () => {
        write(canvas, title, penOf(faces, look.hand, size, quiet), from, base, room, what.key, s);
      });
    }
  }, { pad: 3, density: 2.5, rank: later ? LATER : 0, stand: { colour: quiet ? C.labelQuiet : C.label, radius: 1.5 } });
}

export interface Sleeved extends Written {
  /** "14 MAR 26", or nothing. */
  date: string;
  score: string;
}

/** What is printed on the card of a sleeve, over an area. Used on its edge and on its front. */
export function sleevePrint(canvas: SkCanvas, look: Look, w: number, h: number, big: boolean) {
  const dark = lightness(look.card) < 0.5;
  const pale = mix(look.card, '#FFF6E0', dark ? 0.5 : 0.62);
  const deep = mix(look.card, '#160E08', 0.45);
  const warm = mix(look.card, '#E8A33C', 0.6);
  if (look.sleeve === 0) {
    // Stripes that run on across the end and turn up at the corner.
    const wide = big ? 9 : 3;
    [pale, warm, deep].forEach((colour, at) => {
      const off = at * wide * 1.35;
      if (big) canvas.drawPath(path(`M-10 ${h * 0.34 + off}H${w * 0.52 - off}Q${w * 0.72 - off} ${h * 0.34 + off} ${w * 0.72 - off} ${h * 0.12}V-10`), ink(colour, 0.95, wide));
      else canvas.drawRect(box(0, h - wide * 1.35 * (3 - at) - 0.5, w, wide), ink(colour, 0.95));
    });
  } else if (look.sleeve === 1) {
    // Rings, as a reel seen through the shell.
    const [x, y] = big ? [w * 0.76, h * 0.3] : [w * 0.8, h * 1.2];
    for (let at = 0; at < 6; at++) canvas.drawCircle(x, y, (big ? 18 : 12) + at * (big ? 15 : 9), ink(at % 2 ? deep : pale, 0.85 - at * 0.08, big ? 6 : 3));
  } else if (look.sleeve === 2) {
    // Lines that thicken as they go down.
    const many = big ? 11 : 6;
    for (let at = 0; at < many; at++) {
      const y = (h * (at + 0.6)) / many;
      canvas.drawRect(box(0, y, w, (h / many) * (0.12 + 0.62 * (at / many))), ink(at > many * 0.6 ? deep : pale, 0.55));
    }
  } else {
    // A grid with a sun going down behind it.
    const step = big ? 16 : 7;
    for (let x = step / 2; x < w; x += step) canvas.drawRect(box(x, 0, big ? 0.9 : 0.6, h), ink(pale, 0.42));
    for (let y = step / 2; y < h; y += step) canvas.drawRect(box(0, y, w, big ? 0.9 : 0.6), ink(pale, 0.42));
    if (big) {
      canvas.drawCircle(w * 0.74, h * 0.3, 44, ink(warm));
      for (let at = 0; at < 5; at++) canvas.drawRect(box(w * 0.74 - 50, h * 0.3 + 4 + at * 8.5, 100, 1.4 + at * 0.9), ink(look.card));
    }
  }
}

/** The round sticker with the score, written with the same marker whoever's tape it was. */
export function sticker(canvas: SkCanvas, faces: Faces | null, score: string, x: number, y: number, r: number, seed: string) {
  const random = seededFrom(`sticker ${seed}`);
  canvas.drawCircle(x + 0.8, y + 1.8, r, soft('#000000', 0.55, r * 0.1));
  canvas.drawCircle(x, y, r, glow(x - r * 0.4, y - r * 0.5, r * 1.9, ['#FF9A45', C.sticker, '#E3620C'], [0, 0.45, 1]));
  // Where it has not been pressed down.
  canvas.drawPath(path(`M${x + r * 0.42} ${y + r * 0.9}Q${x + r * 0.62} ${y + r * 0.5} ${x + r * 0.96} ${y + r * 0.28}`), ink('#FFC08A', 0.75, r * 0.06));
  if (!faces) return;
  const size = (score.length > 3 ? 0.76 : 0.94) * r;
  canvas.save();
  canvas.rotate(-14 + random() * 22, x, y);
  write(canvas, score, { face: faces.marker, hand: 'marker', colour: C.marker, size }, x - size * 0.27 * score.length, y + size * 0.37, r * 1.8, seed);
  canvas.restore();
}

/** The edge of a card sleeve. It is drawn at the size of the whole tape, and begins where the tape goes in. */
export function sleeveSheet(w: number, h: number, what: Sleeved, faces: Faces, writes: boolean, later = false): Sheet {
  const { s, poke } = spineParts(w, h);
  const { look } = what;
  const name = ['sleeve', what.key, what.title, look.label, look.sleeve, look.accent, look.card, look.length, look.hand, what.date, what.score, writes, w, h].join('/');
  const long = w - poke;
  return drawn(name, long, h, (canvas) => {
    const random = seededFrom(`sleeve ${what.key}`);
    const seed = Math.floor(random() * 90);
    const worn = 1.2 + random() * 1.6;
    // Card, so its corners have gone soft; and a half-moon for the thumb.
    const thumb = 8 * s;
    const shape = path(
      `M0 ${1 * s}H${long - worn}Q${long} ${1 * s} ${long} ${worn + 1 * s}V${h - 1.4}Q${long - 0.4} ${h} ${long - worn * 0.7} ${h}H0V${h / 2 + thumb}Q${thumb * 0.95} ${h / 2 + thumb * 0.8} ${thumb * 0.95} ${h / 2}Q${thumb * 0.95} ${h / 2 - thumb * 0.8} 0 ${h / 2 - thumb}Z`,
    );
    canvas.save();
    canvas.translate(2, 3.6);
    canvas.drawPath(shape, soft('#080300', 0.75, 3.6));
    canvas.restore();
    canvas.drawPath(shape, ink(look.card));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    sleevePrint(canvas, look, long, h, false);
    canvas.restore();
    const label = { x: 14 * s, y: 7 * s, w: long - 106 * s, h: 30 * s };
    canvas.save();
    canvas.translate(label.x, label.y);
    canvas.rotate((random() - 0.5) * 0.9, label.w / 2, label.h / 2);
    const edge = labelPaper(canvas, look, null, label.w, label.h, seed, false);
    if (writes) {
      const size = 17 * s;
      const middle = edge.top + (label.h - edge.top - edge.foot) / 2;
      dry(canvas, { x: 0, y: 0, w: label.w, h: label.h }, look.hand, seed, () => {
        write(canvas, what.title, penOf(faces, look.hand, size), edge.left, middle + (look.hand === 'biro' ? 0.3 : 0.37) * size, label.w - edge.left - edge.right, what.key, s);
      });
    }
    canvas.restore();
    if (what.date) {
      const dark = lightness(look.card) < 0.56;
      // On a slip of its own: the card has print all over it.
      const slip = { w: 43 * s, h: 14 * s };
      const x = long - 86 * s;
      canvas.save();
      canvas.rotate(-1.6 + random() * 2.4, x + slip.w / 2, h / 2);
      canvas.drawRect(box(x, h / 2 - slip.h / 2, slip.w, slip.h), ink(dark ? mix(look.card, '#120B06', 0.55) : mix(look.card, '#FFF7E4', 0.7), 0.94));
      print(canvas, faces.print, what.date, x + slip.w / 2, h / 2 + 3.2 * s, 9 * s, dark ? '#FFF6E2' : '#2A2118', { track: 0.35, align: 'middle' });
      canvas.restore();
    }
    if (what.score) sticker(canvas, faces, what.score, long - 20 * s, h / 2 + (random() - 0.5) * 2, 18 * s, what.key);
  }, { pad: 10, density: 2.5, rank: later ? LATER : 0, stand: { colour: look.card, radius: 1.5 } });
}
