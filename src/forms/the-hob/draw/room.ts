import { BlendMode, ClipOp, Skia, type SkCanvas } from '@shopify/react-native-skia';

import { SILL, TILE } from '../measures';
import { C } from '../palette';
import { seededFrom } from '../seed';
import { at, ball, blob, drawSheet, grain, ink, inside, pathOf, rect, soft, wash, type Random, type Sheet } from './kit';

/** The wall, the worktop, the hob let into it, and what is screwed to or stood on them. */


const rounded = (x: number, y: number, w: number, h: number, r: number) =>
  Skia.PathBuilder.Make().addRRect(Skia.RRectXY(rect(x, y, w, h), r, r)).build();

/** Glazed by hand, so no two are quite one colour or quite flat. What is the same on all of them is drawn in one go. */
function drawTiles(canvas: SkCanvas, w: number, h: number, random: Random, odd: boolean) {
  canvas.drawRect(rect(0, 0, w, h), ink(C.grout));
  const rows = Math.ceil(h / TILE.h);
  const spare = Math.floor(random() * 5);
  const [joints, lights, shades, windows, cracks]: string[][] = [[], [], [], [], []];
  for (let row = 0; row <= rows; row++) {
    const shift = row % 2 ? -TILE.w / 2 : 0;
    joints.push(`M0 ${row * TILE.h - 1.4}h${w}v2.8h${-w}Z`);
    for (let x = shift; x < w + 2; x += TILE.w) joints.push(`M${x - 1.4} ${row * TILE.h + 1.4}h2.8v${TILE.h - 2.8}h-2.8Z`);
  }
  // Gritty, but only where it shows between the tiles.
  grain(canvas, 'fine', 0, 0, w, h, 0.6, { seed: 4, only: pathOf(joints.join('')) });
  for (let row = 0; row < rows; row++) {
    const shift = row % 2 ? -TILE.w / 2 : 0;
    for (let col = 0; col * TILE.w + shift < w; col++) {
      const [x, y] = [col * TILE.w + shift + 0.9, row * TILE.h + 0.9];
      const [tw, th] = [TILE.w - 1.8, TILE.h - 1.8];
      // One was replaced, and they no longer made the colour.
      const newer = odd && row === 1 && col === spare;
      const tone = random();
      const face = newer ? ['#E9EDDC', '#DDE3CC', '#D2D9BF'] : tone > 0.66 ? ['#E9F0E4', '#DCE6D7', '#CFDBCA'] : tone > 0.3 ? ['#E4ECDF', '#D8E2D2', '#CAD6C4'] : ['#DEE8DB', '#D1DDCD', '#C3D0BE'];
      canvas.drawRRect(Skia.RRectXY(rect(x, y, tw, th), 1.8, 1.8), wash(x, y, x + tw * 0.4, y + th, face));
      lights.push(`M${x + 1} ${y + th - 1}V${y + 1}H${x + tw - 1}`);
      shades.push(`M${x + 1} ${y + th - 0.6}H${x + tw - 0.6}V${y + 1}`);
      // The window, in each of them, each a little out of true.
      const lean = 5 + random() * 5;
      const from = x + 5 + random() * 5;
      windows.push(`M${from + lean} ${y + 4}h${9 + random() * 5}l${-lean} ${th - 12}h${-10 - random() * 3}Z`);
      if (random() > 0.86) {
        const [cx, cy] = [x + random() * tw, y + random() * th];
        cracks.push(`M${cx} ${cy}l${(random() - 0.5) * 18} ${(random() - 0.5) * 14}l${(random() - 0.5) * 16} ${(random() - 0.5) * 12}`);
      }
    }
  }
  canvas.drawPath(pathOf(lights.join('')), ink('#FFFFFF', 0.85, 1.3));
  canvas.drawPath(pathOf(shades.join('')), ink('#7F9079', 0.42, 1.2));
  canvas.drawPath(pathOf(windows.join('')), soft('#FFFFFF', 0.36, 0.9));
  if (cracks.length > 0) canvas.drawPath(pathOf(cracks.join('')), ink('#6E7F69', 0.34, 0.45));
}

export const wallSheet = (w: number, h: number): Sheet =>
  drawSheet(`wall-${w}-${h}`, w, h, (canvas) => {
    drawTiles(canvas, w, h, seededFrom('wall'), true);
    canvas.drawRect(rect(0, 0, w, h), wash(0, 0, w, h, ['rgba(255,255,240,0.28)', 'rgba(255,255,255,0)', 'rgba(40,60,44,0.2)']));
  }, { opaque: true, rank: 0, density: 2, stand: { colour: C.tile } });

/**
 * Boards and shelves are the same for a long way across, so they are painted
 * this many times too short and drawn out to their length (`Laid`).
 */
const SHORT = 2;
/** Draw as if at full length, on a sheet that is short. */
function atLength(canvas: SkCanvas, draw: () => void) {
  canvas.save();
  canvas.scale(1 / SHORT, 1);
  draw();
  canvas.restore();
}

/** Scrubbed boards run the way you read, one to a line. `w` is their full length, on a sheet that is short. */
function drawBoard(canvas: SkCanvas, w: number, h: number, seed: number, random: Random) {
  const tones = ['#E6D1AB', '#DFC79C', '#E3CCA2', '#DAC295'];
  const short = w / SHORT;
  canvas.drawRect(rect(0, 0, short, h), ink(tones[seed % tones.length]));
  grain(canvas, 'board', 0, 0, short, h, 0.5, { seed: 11 + seed * 17, mode: BlendMode.Multiply, lift: 0.62, long: 1.4 });
  grain(canvas, 'streak', 0, 0, short, h, 0.5, { seed: 40 + seed * 9, long: 1.3 });
  atLength(canvas, () => {
    canvas.clipRect(rect(0, 0, w, h), ClipOp.Intersect, false);
    if (seed % 3 === 1) {
      // A knot, and the grain that had to go round it.
      const [kx, ky] = [w * (0.55 + random() * 0.35), h * (0.3 + random() * 0.4)];
      for (let i = 5; i > 0; i--) canvas.drawOval({ x: kx - i * 5.2, y: ky - i * 1.5, width: i * 10.4, height: i * 3 }, ink('#8A6233', 0.12 + (5 - i) * 0.03, 0.8));
      canvas.drawOval({ x: kx - 4.6, y: ky - 2, width: 9.2, height: 4 }, ink('#6E4A22', 0.62));
    }
    // Years of knives.
    for (let i = 0; i < 3; i++) {
      const [x, at0] = [random() * w, random() * h];
      canvas.drawLine(x, at0, x + 14 + random() * 30, at0 + (random() - 0.5) * 7, ink('#7A5A30', 0.22, 0.5));
    }
  });
  canvas.drawLine(0, 0.8, short, 0.8, ink('#FFF8E4', 0.75, 1));
  canvas.drawLine(0, h - 0.7, short, h - 0.7, ink('#6E4F28', 0.62, 1.3));
}

/** To be drawn out to `w`. */
export const boardSheet = (w: number, h: number, which: number): Sheet =>
  drawSheet(`board-${w}-${h}-${which}`, Math.ceil(w / SHORT), h, (canvas) => drawBoard(canvas, w, h, which, seededFrom(`board ${which}`)), {
    opaque: true, rank: 0, density: 2, stand: { colour: C.board },
  });

/** The worktop under it all: staves on end, so that it looks the same however far the page has gone. A strip, to be drawn down to its depth. */
export const worktopSheet = (w: number): Sheet =>
  drawSheet(`worktop-${w}`, w, 44, (canvas) => {
    const h = 44;
    canvas.drawRect(rect(0, 0, w, h), ink('#BF9C69'));
    const random = seededFrom('worktop');
    for (let x = 0; x < w;) {
      const wide = 26 + random() * 22;
      canvas.drawRect(rect(x, 0, wide, h), ink(random() > 0.5 ? '#D9B985' : '#93703F', 0.1 + random() * 0.22));
      canvas.drawLine(x, 0, x, h, ink('#5E421C', 0.55, 0.9));
      canvas.drawLine(x + 1, 0, x + 1, h, ink('#F1DBB2', 0.35, 0.7));
      x += wide;
    }
    grain(canvas, 'stave', 0, 0, w, h, 0.34, { seed: 8 });
  }, { opaque: true, density: 1.5, rank: 0, stand: { colour: '#C09E6C' } });

/** The front edge of the worktop, where the matches live. To be drawn out to `w`. */
export const lipSheet = (w: number, h: number): Sheet =>
  drawSheet(`lip-${w}-${h}`, Math.ceil(w / SHORT), h, (canvas) => {
    const short = Math.ceil(w / SHORT);
    canvas.drawRect(rect(-40, -5, short + 80, 14), soft('#2A1605', 0.42, 6));
    drawBoard(canvas, w, h, 7, seededFrom('lip'));
    canvas.drawRect(rect(0, 0, short, h), wash(0, 0, 0, h, ['rgba(96,62,24,0.1)', 'rgba(74,44,14,0.42)']));
    canvas.drawRect(rect(0, 0, short, 3), wash(0, 0, 0, 3, ['#FFF7E0', '#C9A66C']));
    canvas.drawLine(0, 3.4, short, 3.4, ink('#5C3D18', 0.6, 0.8));
  }, { rank: 0, density: 2, pad: 12, stand: { colour: '#C9AC7A' } });

// ---- the hob -------------------------------------------------------------------

export interface RingAt {
  x: number;
  y: number;
  /** Of the pan that stands on it. */
  r: number;
}

/** A burner and the iron that holds the pan over it. */
function drawRing(canvas: SkCanvas, { x, y, r }: RingAt, big: boolean) {
  canvas.drawCircle(x, y, r * 1.2, ball(x, y, r * 1.2, ['#050607', '#0E0F11', '#1B1D20'], [0, 0.7, 1], 0));
  canvas.drawCircle(x, y, r * 1.2, wash(x - r, y - r, x + r, y + r, ['rgba(0,0,0,0.9)', 'rgba(120,128,136,0.5)'], undefined, 1.2));
  // The brass burner, its ports, and its cap.
  const burner = r * (big ? 0.5 : 0.46);
  canvas.drawCircle(x, y, burner, ball(x, y, burner, ['#E8C87C', '#A47A2C', '#4E3710'], [0, 0.5, 1]));
  const ports = big ? 36 : 22;
  for (let i = 0; i < ports; i++) {
    const [dx, dy] = at((i * 360) / ports, burner * 0.92);
    canvas.drawCircle(x + dx, y + dy, burner * 0.045, ink('#1A0F02', 0.9));
  }
  canvas.drawCircle(x, y, burner * 0.78, ball(x, y, burner * 0.78, ['#565A5F', '#25282B', '#0D0E10'], [0, 0.5, 1]));
  canvas.drawPath(pathOf(`M${x - burner * 0.5} ${y - burner * 0.2}Q${x - burner * 0.36} ${y - burner * 0.52} ${x} ${y - burner * 0.56}`), ink('#FFFFFF', 0.3, burner * 0.06));
  // Cast iron: four fingers in from a ring.
  const bar = r * (big ? 0.105 : 0.13);
  const irons = (paint: ReturnType<typeof ink>) => {
    canvas.drawCircle(x, y, r * 1.2, paint);
    for (let i = 0; i < 4; i++) {
      const [[x0, y0], [x1, y1]] = [at(45 + i * 90, r * 0.36), at(45 + i * 90, r * 1.36)];
      canvas.drawLine(x + x0, y + y0, x + x1, y + y1, paint);
    }
  };
  canvas.save();
  canvas.translate(r * 0.03, r * 0.07);
  irons(soft('#000000', 0.8, r * 0.03, bar * 1.1));
  canvas.restore();
  irons(ink('#0C0D0F', 1, bar));
  irons(ink('#33373B', 1, bar * 0.72));
  canvas.save();
  canvas.translate(-bar * 0.14, -bar * 0.16);
  irons(ink('#777E85', 0.65, bar * 0.18));
  canvas.restore();
}

/** How much of the enamel is painted: every line of the hob is a part of it. */
export const IRON = 96;
/** Vitreous enamel, black, with the pin-pricks it always has, and the steel it is set in down both sides. */
export const ironSheet = (w: number): Sheet =>
  drawSheet(`iron-${w}`, w, IRON, (canvas) => {
    canvas.drawRect(rect(0, 0, w, IRON), ink(C.iron));
    grain(canvas, 'fine', 0, 0, w, IRON, 0.2, { seed: 30, mode: BlendMode.Screen, lift: -0.55 });
    const random = seededFrom('iron 0');
    for (let i = 0; i < (w * IRON) / 900; i++) canvas.drawCircle(random() * w, random() * IRON, 0.35 + random() * 0.35, ink('#FFFFFF', 0.16 + random() * 0.2));
    drawTrim(canvas, w, IRON);
  }, { opaque: true, rank: 0, stand: { colour: C.iron } });

/** A ring by itself, in the middle of its sheet. */
export const ringSheet = (r: number, big: boolean): Sheet => {
  const half = Math.ceil(r * 1.42);
  return drawSheet(`ring-${r}-${big}`, half * 2, half * 2, (canvas) => drawRing(canvas, { x: half, y: half, r }, big), { rank: 0 });
};

/** The steel it is set in, down both sides. */
function drawTrim(canvas: SkCanvas, w: number, h: number) {
  canvas.drawRect(rect(0, 0, 5, h), wash(0, 0, 5, 0, ['#6E757B', '#FFFFFF', '#B4BBC0', '#53595F']));
  canvas.drawRect(rect(w - 5, 0, 5, h), wash(w - 5, 0, w, 0, ['#53595F', '#D9DDE0', '#A0A7AC', '#4B5157']));
  canvas.drawRect(rect(5, 0, 4, h), wash(5, 0, 9, 0, ['rgba(0,0,0,0.75)', 'rgba(0,0,0,0)']));
}

export const HOB_CORNER = 13;

/** The steel round the top of the hob. If it `fades`, it turns into the trim of the lines below on its way down. */
function drawFrame(canvas: SkCanvas, w: number, h: number, fades: boolean) {
  const steel = (paint: ReturnType<typeof ink>) => canvas.drawPath(pathOf(`M2.4 ${h + 8}V${HOB_CORNER}Q2.4 2.4 ${HOB_CORNER} 2.4H${w - HOB_CORNER}Q${w - 2.4} 2.4 ${w - 2.4} ${HOB_CORNER}V${h + 8}`), paint);
  steel(ink('#565C62', 1, 5));
  steel(wash(0, 0, w, fades ? h * 0.5 : 0, ['#FFFFFF', '#C4CACF', '#F4F6F7', '#969DA3'], undefined, 3.6));
  if (!fades) return;
  canvas.saveLayer();
  drawTrim(canvas, w, h);
  const into = wash(0, HOB_CORNER, 0, h * 0.6, ['rgba(0,0,0,0)', 'rgba(0,0,0,1)']);
  into.setBlendMode(BlendMode.DstIn);
  canvas.drawRect(rect(-20, -20, w + 40, h + 40), into);
  canvas.restore();
}

/** The three sides of it, each no larger than the steel is: there is nothing in the middle. */
export function frameSheets(w: number, h: number, fades: boolean): { sheet: Sheet; x: number; y: number }[] {
  const down = fades ? Math.ceil(h * 0.6) : h;
  const across = HOB_CORNER + 1;
  const sides = { top: [-1, -1, w + 2, across + 1], left: [-1, across, 11, down - across], right: [w - 10, across, 11, down - across] } as const;
  return Object.entries(sides).map(([side, [x, y, sw, sh]]) => ({
    x, y,
    sheet: drawSheet(`frame-${side}-${w}-${h}-${fades}`, sw, sh, (canvas) => {
      canvas.translate(-x, -y);
      drawFrame(canvas, w, h, fades);
    }, { rank: 0 }),
  }));
}

/** The front of the hob, and its shadow on the wood. */
export const sillSheet = (w: number): Sheet =>
  drawSheet(`sill-${w}`, w, SILL, (canvas) => {
    const edge = pathOf(`M0 0H${w}V2Q${w} 11 ${w - 12} 11H12Q0 11 0 2Z`);
    canvas.save();
    canvas.translate(1, 3.5);
    canvas.drawPath(edge, soft('#1A0D02', 0.6, 3.6));
    canvas.restore();
    canvas.drawPath(edge, wash(0, 0, 0, 11, ['#17191C', '#17191C', '#E8EBED', '#A5ACB1', '#5A6066'], [0, 0.3, 0.42, 0.72, 1]));
    canvas.drawPath(pathOf(`M9 5.6H${w - 9}`), ink('#FFFFFF', 0.9, 0.7));
  }, { pad: 10, rank: 0, density: 2 });

// ---- fire -----------------------------------------------------------------------

/** A crown of gas flames round a pan `r` across the half. It takes turns with itself in a mirror. */
export const flameSheet = (r: number): Sheet => {
  const size = Math.ceil(r * 2.9);
  return drawSheet(`flame-${r}`, size, size, (canvas) => {
    const random = seededFrom('flame 0');
    canvas.save();
    canvas.translate(size / 2, size / 2);
    canvas.drawCircle(0, 0, r * 1.06, soft('#2B7BFF', 0.75, r * 0.11, r * 0.17));
    const count = 34;
    for (let i = 0; i < count; i++) {
      canvas.save();
      canvas.rotate((i * 360) / count + (random() - 0.5) * 4, 0, 0);
      const from = r * 0.93;
      const tall = r * (0.2 + random() * 0.16);
      const half = r * 0.062;
      const lean = (random() - 0.5) * r * 0.08;
      const tongue = (long: number, wide: number) =>
        pathOf(`M${from} ${-wide}Q${from + long * 0.5} ${-wide * 1.5} ${from + long} ${lean}Q${from + long * 0.5} ${wide * 1.5} ${from} ${wide}Z`);
      canvas.drawPath(tongue(tall * 1.12, half * 1.25), soft('#3C8DFF', 0.55, r * 0.018));
      canvas.drawPath(tongue(tall, half), wash(from, 0, from + tall, 0, ['#1B4FE0', '#3F95FF', '#A9E0FF', 'rgba(222,244,255,0)'], [0, 0.3, 0.72, 1]));
      canvas.drawPath(tongue(tall * 0.5, half * 0.5), ink('#E8F8FF', 0.85));
      // Something has boiled over at some point.
      if (random() > 0.9) canvas.drawPath(tongue(tall * 1.25, half * 0.55), wash(from, 0, from + tall * 1.25, 0, ['rgba(255,170,60,0.2)', '#FFB347', 'rgba(255,120,40,0)']));
      canvas.restore();
    }
    canvas.restore();
  }, { rank: 0, density: 2 });
};

export const glowSheet = (r: number): Sheet => {
  const size = Math.ceil(r * 3.2);
  return drawSheet(`glow-${r}`, size, size, (canvas) => {
    canvas.drawCircle(size / 2, size / 2, size / 2, ball(size / 2, size / 2, size / 2, ['rgba(80,160,255,0.75)', 'rgba(60,130,255,0.5)', 'rgba(40,100,255,0)'], [0, 0.62, 1], 0));
  }, { rank: 2, density: 1 });
};

/** A wisp of steam, to be sent up and lost. */
export const steamSheet = (which: number): Sheet =>
  drawSheet(`steam-${which}`, 34, 64, (canvas) => {
    const line = pathOf(which ? 'M16 60C4 48 27 40 16 27S9 13 19 4' : 'M17 60C30 47 6 41 18 28S24 12 13 4');
    canvas.drawPath(line, soft('#FFFFFF', 0.4, 4.2, 9));
    canvas.drawPath(line, soft('#FFFFFF', 0.55, 1.9, 3.4));
  }, { rank: 2, density: 1.5, pad: 6 });

// ---- the knob ---------------------------------------------------------------------

/** What is printed on the hob round it: off at the top, a flame at the bottom. */
export const dialSheet = (size: number): Sheet =>
  drawSheet(`knob-ring-${size}`, size, size, (canvas) => {
    const m = size / 2;
    for (let i = 0; i <= 12; i++) {
      const [[x0, y0], [x1, y1]] = [at(-90 + i * 14.6, m * 0.86), at(-90 + i * 14.6, m * (i % 6 ? 0.93 : 0.99))];
      canvas.drawLine(m + x0, m + y0, m + x1, m + y1, ink('#F6F0E2', i % 6 ? 0.55 : 1, 1.3));
    }
    // Off, and on.
    canvas.drawCircle(m, m * 0.03, m * 0.075, ink('#F6F0E2', 1, 1.4));
    canvas.save();
    canvas.translate(m, size * 0.985);
    canvas.drawPath(pathOf('M0 4.4C-4.6 4.4 -4.4 -0.6 -1.4 -2.8C-1.4 -1 0 -1 0.2 -3C0.4 -5.2 -0.6 -6.4 -0.6 -6.4C3.6 -4.8 4.4 -1.6 4 1C3.6 3.4 2 4.4 0 4.4Z'), ink('#FF7A5C'));
    canvas.restore();
  }, { pad: 7, rank: 0 });

/** The knob itself, pointing up: off. */
export const knobSheet = (size: number): Sheet =>
  drawSheet(`knob-${size}`, size, size, (canvas) => {
    const m = size / 2;
    canvas.drawCircle(m + 1.2, m + 3.4, m * 0.98, soft('#000000', 0.8, 2.6));
    // Fluted for a wet hand.
    const flutes = Array.from({ length: 72 }, (_, i) => {
      const [x, y] = at(i * 5, m * (Math.floor(i / 2) % 2 ? 0.98 : 0.92));
      return `${(m + x).toFixed(2)} ${(m + y).toFixed(2)}`;
    });
    canvas.drawPath(pathOf(`M${flutes.join('L')}Z`), wash(0, 0, size, size, ['#EDE6D2', '#B5AA8C', '#5C543F']));
    canvas.drawCircle(m, m, m * 0.82, ball(m, m, m * 0.82, ['#FFFFFF', '#F5F0E0', '#CFC6AC'], [0, 0.55, 1]));
    canvas.drawCircle(m, m, m * 0.82, wash(0, 0, size, size, ['rgba(255,255,255,1)', 'rgba(110,98,68,0.7)'], undefined, 1));
    // The bar you take hold of.
    const bar = rounded(m - m * 0.17, m - m * 0.88, m * 0.34, m * 1.6, m * 0.15);
    canvas.save();
    canvas.translate(1.4, 2.4);
    canvas.drawPath(bar, soft('#3B3018', 0.55, 1.6));
    canvas.restore();
    canvas.drawPath(bar, wash(m - m * 0.17, 0, m + m * 0.17, 0, ['#FFFFFF', '#F1EBD9', '#BDB293']));
    canvas.drawPath(rounded(m - m * 0.045, m - m * 0.8, m * 0.09, m * 0.46, m * 0.045), ink(C.red));
  }, { pad: 8, rank: 0, stand: { colour: '#EFE8D5', radius: size / 2 } });

// ---- signs, tape, paper --------------------------------------------------------------

/** An enamelled iron sign, two coats and a border, screwed to the tiles. */
export const signSheet = (w: number, h: number, on: boolean): Sheet =>
  drawSheet(`sign-${w}-${h}-${on}`, w, h, (canvas) => {
    const random = seededFrom(`sign ${on}`);
    const plate = rounded(0, 0, w, h, 5);
    canvas.save();
    canvas.translate(1.2, on ? 3.4 : 2);
    canvas.drawPath(plate, soft('#1D2A1F', on ? 0.62 : 0.45, on ? 3 : 1.8));
    canvas.restore();
    canvas.drawPath(plate, ink(on ? '#0E2A20' : '#A9A48F'));
    const face = rounded(0.5, 0.2, w - 1, h - 1.4, 5);
    canvas.drawPath(face, on ? wash(0, 0, w * 0.3, h, ['#357A60', '#1F5140', '#163D30']) : wash(0, 0, w * 0.3, h, ['#FFFFFF', '#FAF6EA', '#E5DFCC']));
    const line = on ? '#F6F1DF' : C.green;
    canvas.drawPath(rounded(3.6, 3.4, w - 7.2, h - 7.8, 3), ink(line, 0.95, 1.5));
    // Domed: it was pressed before it was fired.
    canvas.drawPath(pathOf(`M7 6.6H${w * 0.62}L${w * 0.5} ${h * 0.42}H7Z`), wash(0, 5, 0, h * 0.45, ['rgba(255,255,255,0.34)', 'rgba(255,255,255,0)']));
    for (const x of [9.5, w - 9.5]) {
      canvas.drawCircle(x, h / 2 - 0.4, 3.4, ink(on ? '#0B1F18' : '#8F8A78', 0.7));
      canvas.drawCircle(x, h / 2 - 0.7, 2.7, ball(x, h / 2, 2.7, ['#FFF3C9', '#C79B42', '#6E4E16'], [0, 0.5, 1]));
      canvas.save();
      canvas.rotate(x < w / 2 ? 28 : -52, x, h / 2 - 0.7);
      canvas.drawLine(x - 1.9, h / 2 - 0.7, x + 1.9, h / 2 - 0.7, ink('#4E390C', 0.9, 0.8));
      canvas.restore();
    }
    const knock = (x: number, y: number, size: number) => {
      canvas.drawPath(blob(x, y, size * 1.4, random, 0.3, 7), ink('#FFFFFF', on ? 0.75 : 0.95));
      canvas.drawPath(blob(x, y, size, random, 0.35, 7), ink('#2A211C'));
      canvas.drawPath(blob(x + size * 0.2, y + size * 0.3, size * 0.5, random, 0.3, 5), ink('#8A4A24', 0.85));
      canvas.drawPath(pathOf(`M${x} ${y + size}q0.6 4 0.2 8`), ink('#8A4A24', 0.2, 1.3));
    };
    if (on) knock(w - 21, 1.6, 2);
    else knock(24, h - 4, 1.8);
  }, { pad: 8, rank: 0, stand: { colour: on ? '#1F5140' : '#FAF6EA', radius: 5 } });

/** Masking tape torn off the roll. */
export const tapeSheet = (w: number, h: number, colour: string, which = 0): Sheet =>
  drawSheet(`tape-${w}-${h}-${colour}-${which}`, w, h, (canvas) => {
    const random = seededFrom(`tape ${w} ${which}`);
    const tear = (x: number, dir: number) => {
      const steps = 7;
      return Array.from({ length: steps + 1 }, (_, i) => `${(x + dir * random() * 3.4).toFixed(2)} ${(dir > 0 ? h - (h * i) / steps : (h * i) / steps).toFixed(2)}`);
    };
    const strip = pathOf(`M${tear(w, -1).join('L')}L${tear(0, 1).join('L')}Z`);
    canvas.save();
    canvas.translate(0.7, 1.7);
    canvas.drawPath(strip, soft('#1A0D02', 0.5, 1.3));
    canvas.restore();
    canvas.drawPath(strip, ink(colour));
    inside(canvas, strip, () => {
      grain(canvas, 'streak', 0, 0, w, h, 0.65, { seed: 9 + which });
      for (let i = 0; i < 4; i++) {
        const x = random() * w;
        canvas.drawLine(x, 0, x + (random() - 0.5) * 9, h, ink(random() > 0.5 ? '#FFFFFF' : '#6B5526', 0.3, 0.7));
      }
      canvas.drawRect(rect(0, 0, w, 1), ink('#FFFFFF', 0.45));
    });
  }, { pad: 5, density: 3, stand: { colour } });

// ---- the shelf -------------------------------------------------------------------------

export const SHELF = 13;
/** An oak shelf along the wall, and the shadow it throws on the tiles. To be drawn out to `w`. */
export const shelfSheet = (w: number): Sheet => {
  const short = Math.ceil(w / SHORT);
  return drawSheet(`shelf-${w}`, short, SHELF, (canvas) => {
    // No wider than the shelf at its ends, where it stops short of a wall.
    canvas.drawRect(rect(-10, 5, short + 20, SHELF), soft('#22301F', 0.42, 4.5));
    canvas.drawRect(rect(0, 0, short, 4), ink('#D9AE74'));
    grain(canvas, 'streak', 0, 0, short, 4, 0.5, { seed: 14, long: 1.6 });
    canvas.drawRect(rect(0, 4, short, SHELF - 4), wash(0, 4, 0, SHELF, ['#B07D45', '#7B5126']));
    grain(canvas, 'streak', 0, 4, short, SHELF - 4, 0.85, { seed: 33, long: 2.6 });
    canvas.drawLine(0, 4.3, short, 4.3, ink('#F6D9A6', 0.8, 0.8));
    canvas.drawLine(0, SHELF - 0.4, short, SHELF - 0.4, ink('#3B230B', 0.8, 1));
  }, { pad: 12, rank: 0, density: 2, stand: { colour: '#A06F3B' } });
};

// ---- the matches --------------------------------------------------------------------------

export const TRAY = 46;
/** A box of matches, pushed half open. The words go on over the label. */
export const matchboxSheet = (w: number, h: number): Sheet =>
  drawSheet(`matchbox-${w}-${h}`, w + TRAY, h, (canvas) => {
    const random = seededFrom('matches');
    const all = rounded(0, 0, w + TRAY, h, 2);
    canvas.save();
    canvas.translate(1.5, 4);
    canvas.drawPath(all, soft('#1F0F02', 0.6, 3.4));
    canvas.restore();
    // The tray, with what is left in it.
    canvas.drawPath(rounded(w - 14, 2.4, TRAY + 12, h - 4.8, 1.4), wash(0, 0, 0, h, ['#F3E6C6', '#D6C08F']));
    const well = rect(w - 14, 5.4, TRAY + 8.6, h - 10.8);
    canvas.drawRect(well, ink('#8B6F3E'));
    canvas.save();
    canvas.clipRect(well, ClipOp.Intersect, true);
    const count = Math.floor((h - 10) / 5.2);
    for (let i = 0; i < count; i++) {
      const y = 8.4 + i * 5.2 + (random() - 0.5) * 1.6;
      const end = w + TRAY - 9 - random() * 4.5;
      const lean = (random() - 0.5) * 3;
      canvas.drawLine(w - 24, y + lean + 1.2, end, y + 1.4, ink('#3B2408', 0.55, 3));
      canvas.drawLine(w - 24, y + lean, end, y, ink('#EBD6A4', 1, 2.7));
      canvas.drawLine(w - 24, y + lean - 0.7, end, y - 0.7, ink('#FFF6DA', 0.85, 0.7));
      // One in there is spent: somebody always puts it back.
      const spent = i === 2;
      canvas.drawOval({ x: end - 3.4, y: y - 2.4, width: 8, height: 4.8 }, spent ? ink('#1E1712') : ball(end, y, 4, ['#F06A54', '#B3202A', '#6E0E12'], [0, 0.5, 1]));
      if (spent) canvas.drawLine(end - 11, y, end - 2, y, ink('#2B1D12', 0.8, 2.4));
    }
    canvas.drawRect(rect(w - 2, 0, 8, h), wash(w - 2, 0, w + 7, 0, ['rgba(30,14,0,0.75)', 'rgba(30,14,0,0)']));
    canvas.restore();
    // The sleeve and its label.
    const sleeve = rounded(0, 0, w, h, 1.6);
    canvas.drawPath(sleeve, wash(0, 0, w * 0.2, h, ['#F8DB5C', C.match, '#D8A81E']));
    inside(canvas, sleeve, () => {
      grain(canvas, 'fine', 0, 0, w, h, 0.5, { seed: 17 });
      // Rubbed at the corners.
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) canvas.drawPath(blob(x, y, 4.6, random, 0.35, 8), ink('#E9DDBB', 0.9));
    });
    canvas.drawRect(rect(4.2, 4.2, w - 8.4, h - 8.4), ink(C.red, 1, 1.6));
    canvas.drawRect(rect(6.8, 6.8, w - 13.6, h - 13.6), ink(C.red, 0.9, 0.6));
    // A cockerel would be somebody's trade mark; a flame is nobody's.
    canvas.save();
    canvas.translate((22 * h) / 50, h / 2 + 1);
    canvas.scale(h / 56, h / 56);
    for (let i = 0; i < 16; i++) {
      const [[x0, y0], [x1, y1]] = [at(i * 22.5, 13), at(i * 22.5, i % 2 ? 15.4 : 17.6)];
      canvas.drawLine(x0, y0, x1, y1, ink(C.red, 0.95, 1.2));
    }
    canvas.drawPath(pathOf('M0 10C-8.4 10 -8.6 1.8 -3.4 -2.4C-3.4 1 -0.6 0.8 -0.2 -3C0.2 -7.4 -2 -10.6 -2 -10.6C6.4 -7.4 8.6 -1.6 8 3C7.3 7.8 4 10 0 10Z'), ink(C.red));
    canvas.drawPath(pathOf('M0.4 8.4C-3.4 8.2 -3.4 4 -0.6 1.8C-0.2 3.6 1.2 3 1.6 0.8C4.6 3.6 4.4 8.2 0.4 8.4Z'), ink(C.match));
    canvas.restore();
    // The striker, down the near edge, with the marks of it.
    canvas.drawRect(rect(0, h - 3.6, w, 3.6), ink('#4A2A1C'));
    for (let i = 0; i < 6; i++) {
      const x = w * (0.2 + random() * 0.6);
      canvas.drawLine(x, h - 3, x + 16 + random() * 18, h - 1.2, ink('#C98A6A', 0.6, 0.7));
    }
    canvas.drawLine(0.6, 0.6, w - 0.6, 0.6, ink('#FFF6C9', 0.9, 0.9));
  }, { pad: 10, rank: 0, density: 2.5, stand: { colour: C.match, radius: 2 } });

/** One match, head to the left. */
export const matchSheet = (): Sheet =>
  drawSheet('match', 62, 9, (canvas) => {
    canvas.drawLine(8, 6.6, 60, 6.6, soft('#1F0F02', 0.5, 1.2, 3));
    canvas.drawLine(6, 4.5, 60, 4.5, ink('#C9A968', 1, 3.6));
    canvas.drawLine(6, 3.9, 60, 3.9, ink('#F6E6BC', 1, 2.2));
    canvas.drawOval({ x: 0, y: 1, width: 11.5, height: 7 }, ball(5, 4.5, 5.6, ['#F47C66', '#B3202A', '#6E0E12'], [0, 0.5, 1]));
  }, { pad: 4, density: 3 });

/** Alight. */
export const flareSheet = (): Sheet =>
  drawSheet('flare', 44, 44, (canvas) => {
    canvas.drawCircle(22, 26, 19, ball(22, 26, 19, ['rgba(255,214,120,0.95)', 'rgba(255,150,40,0.45)', 'rgba(255,120,20,0)'], [0, 0.45, 1], 0));
    canvas.drawPath(pathOf('M22 33C13 33 13 24 18 18C18.6 22 21 21 21.4 16C21.8 11 19 6 19 6C28 10 32 17 31 25C30.4 30 27 33 22 33Z'), wash(0, 6, 0, 33, ['#FFF3B8', '#FFC23D', '#FF7A1E']));
    canvas.drawPath(pathOf('M22.4 32C18 31.6 18.4 27 21.4 24C22 26 23.4 25.4 23.8 23C27 26 27 31.6 22.4 32Z'), ink('#FFFBE6'));
  }, { density: 2.5 });

// ---- the plate rack -------------------------------------------------------------------------

/** One shelf of the rack against the tiles: spindles behind, a grooved board to stand in, a broad front to write on. */
export const rackSheet = (w: number, h: number, boardY: number, columns: number, first: boolean): Sheet =>
  drawSheet(`rack-${w}-${h}-${boardY}-${columns}-${first}`, w, h, (canvas) => {
    drawTiles(canvas, w, h, seededFrom(`rack ${first}`), false);
    canvas.drawRect(rect(0, 0, w, h), wash(0, 0, w, 0, ['rgba(30,46,34,0.2)', 'rgba(30,46,34,0)', 'rgba(30,46,34,0.12)']));
    const each = w / columns;
    const spindle = (x: number, thick: number) => {
      canvas.drawRect(rect(x + 2.5, 0, thick, boardY), soft('#22301F', 0.42, 2.2));
      canvas.drawRect(rect(x, 0, thick, boardY), wash(x, 0, x + thick, 0, ['#F3D6A2', '#C9975A', '#7E5429']));
      grain(canvas, 'streak', x, 0, thick, boardY, 0.6, { seed: Math.abs(Math.round(x)) % 40, long: 2.6, turned: true });
    };
    for (let i = 0; i < columns; i++) {
      for (const part of [0.26, 0.5, 0.74]) spindle(each * (i + part) - 2.4, 4.8);
    }
    for (let i = 1; i < columns; i++) spindle(each * i - 3.6, 7.2);
    spindle(-3, 10);
    spindle(w - 7, 10);
    if (first) {
      canvas.drawRect(rect(0, 0, w, 9), wash(0, 0, 0, 9, ['#E9C48C', '#B07D45', '#7B5126']));
      grain(canvas, 'streak', 0, 0, w, 9, 0.7, { seed: 50, long: 5 });
    }
    const tall = h - boardY;
    canvas.drawRect(rect(0, boardY - 3, w, 6), soft('#22301F', 0.5, 3));
    // The top of the shelf, with the groove.
    canvas.drawRect(rect(0, boardY - 7, w, 9), wash(0, boardY - 7, 0, boardY + 2, ['#C79A60', '#EBC893']));
    canvas.drawRect(rect(0, boardY - 4, w, 2.2), ink('#6B4218', 0.65));
    canvas.save();
    canvas.clipRect(rect(0, boardY + 2, w, tall), ClipOp.Intersect, false);
    canvas.drawRect(rect(0, boardY + 2, w, tall - 9), ink('#E6CFA6'));
    grain(canvas, 'board', 0, boardY + 2, w, tall, 0.6, { seed: first ? 61 : 83, mode: BlendMode.Multiply, lift: 0.62, long: 2.5 });
    canvas.restore();
    canvas.drawLine(0, boardY + 2.6, w, boardY + 2.6, ink('#FFF6DE', 0.9, 1.1));
    canvas.drawRect(rect(0, h - 8, w, 8), wash(0, h - 8, 0, h, ['rgba(34,48,31,0.6)', 'rgba(34,48,31,0)']));
    canvas.drawLine(0, h - 8, w, h - 8, ink('#5E3D17', 0.8, 1.4));
  }, { opaque: true, rank: 0, density: 2, stand: { colour: '#D5CDB0' } });

/** A little enamel disc with a mark out of ten on it. */
export const markSheet = (size: number, gold: boolean): Sheet =>
  drawSheet(`mark-${size}-${gold}`, size, size, (canvas) => {
    const m = size / 2;
    canvas.drawCircle(m + 0.6, m + 1.8, m, soft('#1E1208', 0.6, 1.5));
    canvas.drawCircle(m, m, m, wash(0, 0, size, size, gold ? ['#FFF0B4', '#C9982C', '#7C5914'] : ['#FFFFFF', '#C9C2AE', '#8B846F']));
    canvas.drawCircle(m, m, m * 0.88, ball(m, m, m, ['#3F8168', '#1F5140', '#143529'], [0, 0.6, 1]));
  }, { pad: 4, density: 3 });
