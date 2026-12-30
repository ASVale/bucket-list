import { ClipOp, FilterMode, MipmapMode, Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import { easelFor } from '../../shared/easel';
import { GrainWanted } from '../../shared/noiseTile';
import { box, glow, ink, path, round, soft, wash } from './brush';
import type { Faces } from './faces';
import { dry, write } from './writing';

/**
 * The first time a graphics card is asked for a blur, a gradient or a letter it
 * builds a small program for it, with the page held up. Left alone, all of them
 * were built inside the first label to be painted: half a second on a slow
 * machine in which nothing answered. Here each kind is asked for once on a scrap
 * of canvas, one to a turn, so that the page can breathe in between.
 *
 * It happens only when something really has to be painted (artwork kept from last
 * time needs none of it), and where there is no card to be had it does nothing.
 */
interface Kind {
  draw(canvas: SkCanvas, faces: Faces | null): void;
  letters?: boolean;
}

const [W, H] = [220, 100];
const card = () => path('M3 0H197Q200 0 200 3V84Q199 88 192 90H3Q0 90 0 87V3Q0 0 3 0Z');
const all = () => box(0, 0, W, H);

/** A fill of the sort `texture` makes, from a scrap of its own. */
function grained(canvas: SkCanvas, filter: FilterMode) {
  const scrap = Skia.Surface.Make(16, 16);
  if (!scrap) return;
  const paint = Skia.Paint();
  paint.setShader(scrap.makeImageSnapshot().makeShaderOptions(TileMode.Repeat, TileMode.Repeat, filter, MipmapMode.None));
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0.3, 0, 0, 0, 0, 0.2, 0, 0, 0, 0, 0.1, 0.5, 0, 0, 0, -0.2]));
  canvas.drawRect(all(), paint);
}

const KINDS: readonly Kind[] = [
  { draw: (canvas) => canvas.drawRect(box(5.3, 5.3, 80, 40), ink('#333333')) },
  {
    draw: (canvas) => {
      const colours = ['#FFFFFF', '#AABBCC', '#332211', '#778899', '#444444'];
      for (const many of [2, 3, 5]) canvas.drawRect(all(), wash(0, 0, 90, 60, colours.slice(0, many)));
      canvas.drawRect(all(), glow(40, 40, 70, ['#FFFFFF', '#AABBCC', '#332211']));
    },
  },
  {
    // As `texture` lays it: straight, and filled in between.
    draw: (canvas) => {
      grained(canvas, FilterMode.Nearest);
      grained(canvas, FilterMode.Linear);
    },
  },
  { draw: (canvas) => canvas.drawPath(card(), ink('#333333')) },
  { draw: (canvas) => canvas.drawPath(card(), soft('#000000', 0.5, 2)) },
  {
    draw: (canvas) => {
      canvas.drawRect(box(9, 9, 99, 70), soft('#000000', 0.5, 6));
      canvas.drawRRect(round(9, 9, 99, 70, 6), soft('#000000', 0.5, 4));
      canvas.drawRRect(round(9, 9, 99, 70, 6), wash(0, 9, 0, 79, ['#FFFFFF', '#AABBCC', '#332211']));
      canvas.drawRRect(round(9, 9, 99, 70, 6), ink('#FFFFFF', 0.2, 0.7));
    },
  },
  {
    draw: (canvas) => {
      canvas.drawPath(card(), wash(0, 0, 0, 90, ['#FFFFFF', '#AABBCC', '#332211', '#444444']));
      canvas.clipPath(card(), ClipOp.Intersect, true);
      canvas.drawRect(all(), ink('#445566', 0.6));
      canvas.drawRect(all(), wash(0, 0, 200, 0, ['#FFFFFF22', '#FFFFFF00', '#00000044']));
    },
  },
  {
    // A label, a little off the straight as they all are.
    draw: (canvas) => {
      canvas.rotate(0.3, 100, 45);
      canvas.drawPath(card(), soft('#000000', 0.55, 0.9));
    },
  },
  {
    draw: (canvas) => {
      canvas.rotate(0.3, 100, 45);
      canvas.clipPath(card(), ClipOp.Intersect, true);
      canvas.drawRect(all(), wash(0, 0, 200, 90, ['#F8F2E2', '#F3EDDB', '#EAE2CB']));
      canvas.drawRect(box(0, 0, 200, 9), ink('#445566'));
    },
  },
  {
    // The keys and the machine: round corners, and four or five tones down them.
    draw: (canvas) => {
      canvas.drawRRect(round(9, 9, 99, 70, 5), ink('#0A0A0B'));
      canvas.drawRRect(round(9, 9, 99, 70, 5), wash(0, 9, 0, 79, ['#B2B3B6', '#66686E', '#45474C', '#323338'], [0, 0.1, 0.5, 1]));
      canvas.drawRRect(round(12.5, 12.5, 92, 63, 3), wash(0, 12, 0, 76, ['#0000001F', '#00000000', '#FFFFFF24']));
    },
  },
  {
    draw: (canvas) => {
      canvas.clipRRect(round(10, 10.3, 97, 67.7, 4.4), ClipOp.Intersect, true);
      canvas.drawRect(all(), wash(0, 9, 0, 79, ['#66686E', '#45474C', '#45474C', '#323338'], [0, 0.18, 0.6, 1]));
    },
  },
  {
    draw: (canvas) => {
      canvas.clipRRect(round(10, 10.3, 97, 67.7, 4.4), ClipOp.Intersect, true);
      grained(canvas, FilterMode.Nearest);
    },
  },
  { draw: (canvas) => canvas.drawLine(9, 9, 90, 14, ink('#334455', 0.5, 1.3)) },
  { draw: (canvas) => canvas.drawPath(path('M9 60C40 20 90 20 160 70'), ink('#334455', 0.5, 1.3)) },
  {
    letters: true,
    draw: (canvas, faces) => {
      if (faces) write(canvas, 'Tape', { face: faces.marker, hand: 'marker', colour: '#202020', size: 20 }, 8, 60, 190, 'warm');
    },
  },
  {
    letters: true,
    draw: (canvas) => {
      canvas.drawRect(all(), ink('#F2EAD2'));
      dry(canvas, { x: 0, y: 0, w: 120, h: 40 }, 'marker', 1, () => canvas.drawRect(box(9, 9, 80, 30), ink('#202020')));
    },
  },
];

const known = new Set<Kind>();
let pens: Faces | null = null;
/** There is no card, or it has gone: nothing to get ready. */
let none = false;

/** The next kind that has not been met. */
const next = (): Kind | undefined => (none ? undefined : KINDS.find((kind) => !known.has(kind) && (!kind.letters || pens !== null)));

/** Draw on a scrap that nobody sees. False if there is no card. */
function scribble(wide: number, tall: number, density: number, draw: (canvas: SkCanvas) => void): boolean {
  const easel = easelFor(Math.ceil(wide * density), Math.ceil(tall * density));
  if (!easel) return false;
  try {
    const canvas = easel.surface.getCanvas();
    canvas.save();
    canvas.scale(density, density);
    draw(canvas);
    canvas.restore();
    easel.surface.flush();
  } finally {
    easel.surface.dispose();
  }
  return true;
}

function meet(kind: Kind) {
  known.add(kind);
  if (!scribble(W, H, 2, (canvas) => kind.draw(canvas, pens))) none = true;
}

/** What a sheet is told to wait for: `sheets.ts` takes the steps, with a turn for the page between them. */
class CardWanted extends GrainWanted {
  constructor() {
    super('card', 1, 1, 1, 1, 1, false);
  }

  override step(): boolean {
    const kind = next();
    if (kind) meet(kind);
    return next() === undefined;
  }
}

/** Called as a drawing begins. Puts it off, by throwing, until the card knows what it will be asked for. */
export function cardReady() {
  if (next()) throw new CardWanted();
}

/** The pens are in, so letters can be met too. */
export function lettersReady(faces: Faces) {
  pens = faces;
}
