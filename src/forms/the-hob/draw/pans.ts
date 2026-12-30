import { BlendMode, Skia, type SkCanvas, type SkPath } from '@shopify/react-native-skia';

import type { Food, Vessel } from '../look';
import type { Stand } from '../Laid';
import { choose, seededFrom } from '../seed';
import { drawFood } from './food';
import { at, ball, blob, circle, drawSheet, grain, ink, inside, pathOf, rect, soft, spun, wash, type Random, type Sheet } from './kit';

/**
 * The pans, from straight above, each as it is really made: a handle and how it
 * is fixed on, a wall with some thickness to it, and the lid that belongs to it.
 * Drawn round the middle of the pan, `r` from there to its rim.
 */

interface Enamel {
  light: string;
  body: string;
  dark: string;
  knob: 'steel' | 'black';
}
const IRONWARE: Record<'volcano' | 'teal', Enamel> = {
  volcano: { light: '#FFAE6E', body: '#E2662A', dark: '#8E3408', knob: 'steel' },
  teal: { light: '#8CC9BD', body: '#2B7A74', dark: '#0F3B3B', knob: 'black' },
};

const shadowOf = (canvas: SkCanvas, path: SkPath, r: number, far = 0.09) => {
  canvas.save();
  canvas.translate(r * far * 0.6, r * far * 1.5);
  canvas.drawPath(path, soft('#0B0602', 0.55, r * 0.07));
  canvas.restore();
};

const rounded = (w: number, h: number, corner: number): SkPath =>
  Skia.PathBuilder.Make().addRRect(Skia.RRectXY(rect(-w / 2, -h / 2, w, h), corner, corner)).build();

/** A rivet, a screw head, a small knob. */
function stud(canvas: SkCanvas, x: number, y: number, r: number, list = ['#FFFFFF', '#BFC5CA', '#5E656B']) {
  canvas.drawCircle(x + r * 0.2, y + r * 0.5, r * 1.1, ink('#000000', 0.45));
  canvas.drawCircle(x, y, r, ball(x, y, r, list, [0, 0.45, 1]));
}

/** A long handle, pointing right from the middle. `turned` puts it where it belongs. */
function longHandle(canvas: SkCanvas, r: number, kind: 'steel' | 'copper' | 'iron' | 'wood') {
  const from = r * 0.94;
  if (kind === 'iron') {
    // Cast in one with the pan, with a hole to hang it by.
    const bar = pathOf(`M${from} ${-r * 0.24}Q${r * 1.12} ${-r * 0.13} ${r * 1.28} ${-r * 0.125}L${r * 1.62} ${-r * 0.17}Q${r * 1.8} ${-r * 0.15} ${r * 1.8} 0Q${r * 1.8} ${r * 0.15} ${r * 1.62} ${r * 0.17}L${r * 1.28} ${r * 0.125}Q${r * 1.12} ${r * 0.13} ${from} ${r * 0.24}Z`);
    shadowOf(canvas, bar, r);
    canvas.drawPath(bar, wash(0, -r * 0.18, 0, r * 0.18, ['#5B5E62', '#2C2E31', '#121315']));
    canvas.drawPath(pathOf(`M${r * 1.14} ${-r * 0.07}L${r * 1.52} ${-r * 0.09}`), ink('#8B9096', 0.6, r * 0.03));
    canvas.save();
    canvas.translate(r * 1.64, 0);
    canvas.drawPath(rounded(r * 0.2, r * 0.13, r * 0.065), ink('#060607'));
    canvas.restore();
    return;
  }
  const strap = pathOf(`M${from} ${-r * 0.17}L${r * 1.16} ${-r * 0.085}H${r * 1.4}V${r * 0.085}H${r * 1.16}L${from} ${r * 0.17}Z`);
  shadowOf(canvas, strap, r);
  canvas.drawPath(strap, kind === 'copper' ? wash(0, -r * 0.12, 0, r * 0.12, ['#F7E3A6', '#C79B42', '#74531A']) : wash(0, -r * 0.12, 0, r * 0.12, ['#FFFFFF', '#B3BABF', '#666D73']));
  const grip = pathOf(`M${r * 1.32} ${-r * 0.1}Q${r * 1.55} ${-r * 0.155} ${r * 1.86} ${-r * 0.13}Q${r * 1.99} ${-r * 0.1} ${r * 1.99} 0Q${r * 1.99} ${r * 0.1} ${r * 1.86} ${r * 0.13}Q${r * 1.55} ${r * 0.155} ${r * 1.32} ${r * 0.1}Z`);
  shadowOf(canvas, grip, r);
  const skins = {
    steel: ['#4B4F54', '#1E2023', '#0A0B0C'], copper: ['#F9E7B0', '#C79B42', '#6E4E16'], wood: ['#D9A469', '#A9713A', '#5F3A17'],
  };
  canvas.drawPath(grip, wash(0, -r * 0.15, 0, r * 0.15, skins[kind]));
  if (kind === 'wood') inside(canvas, grip, () => grain(canvas, 'streak', r * 1.3, -r * 0.2, r * 0.75, r * 0.4, 0.8, { seed: 12, long: 1.6 }));
  canvas.drawPath(pathOf(`M${r * 1.42} ${-r * 0.075}Q${r * 1.62} ${-r * 0.105} ${r * 1.84} ${-r * 0.085}`), ink('#FFFFFF', kind === 'copper' ? 0.75 : 0.38, r * 0.03));
  canvas.drawCircle(r * 1.88, 0, r * 0.045, ink('#000000', 0.7));
  stud(canvas, r * 1.05, -r * 0.055, r * 0.032);
  stud(canvas, r * 1.05, r * 0.055, r * 0.032);
}

/** The two ears of a casserole. */
function ears(canvas: SkCanvas, r: number, paint: () => ReturnType<typeof ink>, deep = 1) {
  for (const side of [0, 180]) {
    canvas.save();
    canvas.rotate(side, 0, 0);
    const ear = pathOf(`M${r * 0.86} ${-r * 0.42}Q${r * 1.02} ${-r * 0.37} ${r * (1.1 + 0.1 * deep)} ${-r * 0.3}Q${r * (1.17 + 0.12 * deep)} 0 ${r * (1.1 + 0.1 * deep)} ${r * 0.3}Q${r * 1.02} ${r * 0.37} ${r * 0.86} ${r * 0.42}Z`);
    shadowOf(canvas, ear, r);
    canvas.drawPath(ear, paint());
    canvas.drawPath(pathOf(`M${r * 1.04} ${-r * 0.24}Q${r * (1.09 + 0.06 * deep)} 0 ${r * 1.04} ${r * 0.24}Q${r * 0.99} 0 ${r * 1.04} ${-r * 0.24}Z`), ink('#000000', 0.55));
    canvas.restore();
  }
}

/** Where the enamel has been knocked off and the iron shows. */
function chip(canvas: SkCanvas, angle: number, r: number, size: number, random: Random) {
  const [x, y] = at(angle, r);
  canvas.drawPath(blob(x, y, size * 1.35, random, 0.3, 6), ink('#FFFFFF', 0.55));
  canvas.drawPath(blob(x, y, size, random, 0.35, 6), ink('#1D1A1A'));
  canvas.drawPath(blob(x + size * 0.2, y + size * 0.2, size * 0.4, random, 0.3, 5), ink('#6B3A20', 0.8));
}

/** Everything but what is in it and what is on it. */
function drawBody(canvas: SkCanvas, vessel: Vessel, r: number, random: Random) {
  const round = circle(0, 0, r);
  const wall = (outer: ReturnType<typeof ink>, rim: ReturnType<typeof ink>, well: string[]) => {
    shadowOf(canvas, round, r, 0.12);
    canvas.drawPath(round, outer);
    canvas.drawCircle(0, 0, r * 0.965, rim);
    canvas.drawCircle(0, 0, r * 0.9, ink('#000000', 0.55));
    // Inside, the light falls on the far wall.
    canvas.drawCircle(0, 0, r * 0.89, wash(-r, -r, r, r, well));
  };
  switch (vessel) {
    case 'steel':
      longHandle(canvas, r, 'steel');
      wall(ink('#5F666C'), wash(-r, -r, r, r, ['#FFFFFF', '#AEB5BA', '#70777D', '#DDE1E4']), ['#6C7379', '#B7BDC2', '#E8EBED']);
      return;
    case 'copper':
      longHandle(canvas, r, 'copper');
      wall(ink('#6A2E12'), wash(-r, -r, r, r, ['#FFD9B4', '#C8703A', '#8A3F18', '#EBA470']), ['#7E8286', '#B9BDC0', '#E6E8EA']);
      return;
    case 'skillet': {
      longHandle(canvas, r, 'iron');
      // A lip each side to pour from.
      for (const turn of [90, -90]) {
        canvas.save();
        canvas.rotate(turn, 0, 0);
        canvas.drawPath(pathOf(`M${r * 0.9} ${-r * 0.2}Q${r * 1.1} 0 ${r * 0.9} ${r * 0.2}Z`), ink('#2A2C2F'));
        canvas.restore();
      }
      wall(ink('#1B1C1E'), wash(-r, -r, r, r, ['#7A7E83', '#36393C', '#1C1D1F', '#4C5054']), ['#0C0D0E', '#1D1F21', '#34373A']);
      return;
    }
    case 'wok':
      longHandle(canvas, r, 'wood');
      wall(ink('#2B2D30'), wash(-r, -r, r, r, ['#A4A9AE', '#4F5358', '#2C2F32', '#7E8388']), ['#1D1F21', '#3B3E42', '#6A6F74']);
      return;
    case 'volcano':
    case 'teal': {
      const { light, body, dark } = IRONWARE[vessel];
      ears(canvas, r, () => wash(0, -r * 0.4, 0, r * 0.4, [light, body, dark]));
      wall(ink(dark), wash(-r, -r, r, r, [light, body, dark, body]), ['#B9AD97', '#E9E0CC', '#FBF6E8']);
      return;
    }
    case 'enamel':
      ears(canvas, r, () => wash(0, -r * 0.4, 0, r * 0.4, ['#5F83C4', '#234A8C', '#122A55']), 0.6);
      wall(ink('#14305F'), wash(-r, -r, r, r, ['#6E92D2', '#234A8C', '#142F5E', '#3F68AE']), ['#C9C4B6', '#EFEBDF', '#FFFFFF']);
      chip(canvas, 200, r * 0.955, r * 0.05, random);
      return;
    case 'tagine':
      wall(ink('#6E2F14'), wash(-r, -r, r, r, ['#E9A67A', '#B9592C', '#7A3415', '#CF7A4A']), ['#5A2510', '#93431F', '#C26C3E']);
      return;
    case 'bowl':
      // The mixing bowl everybody's grandmother had, near enough: diamonds pressed into the outside.
      wall(ink('#A98A55'), wash(-r, -r, r, r, ['#FFFDF2', '#E9D9B2', '#B99A62', '#F2E6C6']), ['#C9C3B4', '#F1EDE2', '#FFFFFF']);
      return;
    case 'dish':
    case 'tin': {
      const [w, h] = [r * 2.24, r * 1.62];
      const tin = vessel === 'tin';
      const ear = rounded(w + r * 0.34, r * 0.72, r * 0.2);
      shadowOf(canvas, ear, r);
      canvas.drawPath(ear, tin ? ink('#3B4045', 1, r * 0.07) : wash(0, -r * 0.4, 0, r * 0.4, ['#FFFFFF', '#E4DFD2', '#A8A08D']));
      const outer = rounded(w, h, r * (tin ? 0.2 : 0.3));
      shadowOf(canvas, outer, r, 0.12);
      canvas.drawPath(outer, tin ? wash(-w / 2, -h / 2, w / 2, h / 2, ['#8D949A', '#4B5157', '#2A2E32', '#646B71']) : wash(-w / 2, -h / 2, w / 2, h / 2, ['#FFFFFF', '#F1EDE1', '#BDB6A3', '#E8E3D5']));
      if (!tin) canvas.drawPath(rounded(w * 0.965, h * 0.95, r * 0.27), ink('#234A8C', 0.9, r * 0.035));
      canvas.drawPath(rounded(w * 0.92, h * 0.89, r * (tin ? 0.14 : 0.22)), ink('#000000', 0.45));
      canvas.drawPath(rounded(w * 0.91, h * 0.88, r * (tin ? 0.13 : 0.21)), tin ? wash(-w / 2, -h / 2, w / 2, h / 2, ['#1C1F22', '#3A3F44', '#565C62']) : wash(-w / 2, -h / 2, w / 2, h / 2, ['#B7B09E', '#EFEBDF', '#FFFFFF']));
      return;
    }
    default:
  }
}

const SQUARE = new Set<Vessel>(['dish', 'tin']);

/** The food, to the walls of whatever it is in. */
function fill(canvas: SkCanvas, vessel: Vessel, r: number, food: Food, random: Random) {
  if (!SQUARE.has(vessel)) {
    drawFood(canvas, 0, 0, r * 0.85, food, random);
    canvas.drawCircle(0, 0, r * 0.85, wash(-r * 0.8, -r * 0.8, r * 0.4, r * 0.4, ['rgba(20,8,2,0.62)', 'rgba(20,8,2,0)'], [0, 0.42], r * 0.12));
    return;
  }
  const [w, h] = [r * 2, r * 1.4];
  const well = rounded(w, h, r * 0.18);
  inside(canvas, well, () => {
    canvas.save();
    canvas.scale(1.22, 1);
    drawFood(canvas, 0, 0, r * 0.98, food, random);
    canvas.restore();
  });
  canvas.drawPath(well, wash(-w / 2, -h / 2, 0, 0, ['rgba(20,8,2,0.6)', 'rgba(20,8,2,0)'], [0, 0.5], r * 0.09));
}

/** Rings turned into a lid, each a line in shade with a line of light under it. */
function rings(canvas: SkCanvas, list: number[], r: number, dark: string, light: string) {
  for (const one of list) {
    canvas.drawCircle(0, 0, r * one, ink(dark, 0.55, r * 0.028));
    canvas.drawCircle(r * 0.01, r * 0.024, r * one, ink(light, 0.6, r * 0.018));
  }
}

function knob(canvas: SkCanvas, r: number, list: string[], size = 0.17) {
  canvas.drawCircle(r * 0.05, r * 0.1, r * size * 1.1, soft('#000000', 0.55, r * 0.05));
  canvas.drawCircle(0, 0, r * size, ball(0, 0, r * size, list, [0, 0.45, 1]));
  canvas.drawCircle(0, 0, r * size * 0.56, ink('#000000', 0.22, r * 0.02));
  canvas.drawOval({ x: -r * size * 0.58, y: -r * size * 0.66, width: r * size * 0.5, height: r * size * 0.3 }, ink('#FFFFFF', 0.75));
}

/** The lid that belongs to it. */
function drawLid(canvas: SkCanvas, vessel: Vessel, r: number, random: Random) {
  const round = circle(0, 0, r * 0.94);
  const gleam = (alpha: number) => canvas.drawPath(pathOf(`M${-r * 0.7} ${-r * 0.16}Q${-r * 0.6} ${-r * 0.6} ${-r * 0.14} ${-r * 0.71}`), soft('#FFFFFF', alpha, r * 0.035, r * 0.085));
  switch (vessel) {
    case 'steel':
      canvas.drawPath(round, spun(0, 0, '#FFFFFF', '#C3C9CE', '#858D93'));
      canvas.drawCircle(0, 0, r * 0.92, wash(-r, -r, r, r, ['#FFFFFF', '#8D949A', '#5A6167', '#C9CED2'], undefined, r * 0.045));
      rings(canvas, [0.7], r, '#5B6268', '#FFFFFF');
      canvas.drawCircle(r * 0.46, -r * 0.34, r * 0.035, ink('#26292C'));
      knob(canvas, r, ['#6B7076', '#1D1F22', '#050506']);
      return;
    case 'copper':
      canvas.drawPath(round, spun(0, 0, '#FFE0C2', '#D07B45', '#94481D'));
      // Beaten by hand, one ring after another.
      for (const [ring, count] of [[0.8, 26], [0.64, 20], [0.48, 14], [0.33, 9]] as const) {
        for (let i = 0; i < count; i++) {
          const [x, y] = at((i * 360) / count + ring * 90 + random() * 5, r * ring);
          canvas.drawCircle(x, y, r * 0.07, wash(x - r * 0.06, y - r * 0.06, x + r * 0.06, y + r * 0.06, ['rgba(90,34,8,0.45)', 'rgba(255,226,196,0.6)']));
        }
      }
      canvas.drawCircle(0, 0, r * 0.92, wash(-r, -r, r, r, ['#FFE3C8', '#A85523', '#6E3211', '#E09A66'], undefined, r * 0.04));
      // The tail of the brass strap it is lifted by.
      canvas.drawPath(rounded(r * 0.62, r * 0.13, r * 0.06), wash(0, -r * 0.07, 0, r * 0.07, ['#FBEBB8', '#C79B42', '#7C5A1B']));
      stud(canvas, -r * 0.24, 0, r * 0.035, ['#FFF2C6', '#C79B42', '#6E4E16']);
      stud(canvas, r * 0.24, 0, r * 0.035, ['#FFF2C6', '#C79B42', '#6E4E16']);
      gleam(0.35);
      return;
    case 'volcano':
    case 'teal': {
      const { light, body, dark, knob: top } = IRONWARE[vessel];
      canvas.drawPath(round, ball(0, 0, r * 0.94, [light, body, body, dark], [0, 0.4, 0.72, 1], 0.28));
      if (vessel === 'volcano') canvas.drawPath(round, ball(0, 0, r * 0.94, ['rgba(255,190,90,0.5)', 'rgba(255,150,60,0)', 'rgba(150,30,0,0.35)'], [0, 0.5, 1], 0.05));
      rings(canvas, [0.8, 0.66, 0.4], r, dark, light);
      grain(canvas, 'fine', -r, -r, r * 2, r * 2, 0.12, { seed: 8 });
      gleam(0.62);
      chip(canvas, 30 + random() * 40, r * 0.92, r * 0.035, random);
      knob(canvas, r, top === 'steel' ? ['#FFFFFF', '#BCC3C8', '#5E656B'] : ['#62666B', '#1B1D1F', '#050505'], 0.16);
      return;
    }
    case 'skillet':
    case 'wok': {
      // Glass, steamed up, so you can nearly see.
      inside(canvas, round, () => {
        canvas.drawPath(round, ink('#E9F1EF', 0.42));
        grain(canvas, 'cloud', -r, -r, r * 2, r * 2, 0.35, { seed: 21, mode: BlendMode.Screen });
        for (let i = 0; i < 34; i++) {
          const [x, y] = at(random() * 360, r * (0.3 + random() * 0.58));
          const size = r * (0.018 + random() * 0.034);
          canvas.drawCircle(x, y, size, ink('#FFFFFF', 0.5));
          canvas.drawCircle(x + size * 0.25, y + size * 0.3, size * 0.7, ink('#3C4A48', 0.22));
        }
      });
      canvas.drawCircle(0, 0, r * 0.905, wash(-r, -r, r, r, ['#FFFFFF', '#A0A7AC', '#5B6268', '#D8DCDF'], undefined, r * 0.085));
      canvas.drawCircle(r * 0.5, -r * 0.4, r * 0.05, wash(r * 0.4, -r * 0.5, r * 0.6, -r * 0.3, ['#FFFFFF', '#6D747A']));
      canvas.drawCircle(r * 0.5, -r * 0.4, r * 0.022, ink('#15171A'));
      gleam(0.8);
      knob(canvas, r, vessel === 'wok' ? ['#E5B57C', '#A9713A', '#5C3816'] : ['#6B7076', '#1D1F22', '#050506']);
      return;
    }
    case 'enamel':
      canvas.drawPath(round, ball(0, 0, r * 0.94, ['#FFFFFF', '#F6F2E6', '#D9D1BC'], [0, 0.55, 1]));
      inside(canvas, round, () => {
        for (let i = 0; i < 70; i++) {
          const [x, y] = at(random() * 360, r * 0.9 * Math.sqrt(random()));
          canvas.drawCircle(x, y, r * (0.006 + random() * 0.014), ink('#234A8C', 0.55));
        }
      });
      canvas.drawCircle(0, 0, r * 0.905, wash(-r, -r, r, r, ['#5C82C6', '#234A8C', '#122A55'], undefined, r * 0.07));
      rings(canvas, [0.6], r, '#B7AE97', '#FFFFFF');
      gleam(0.9);
      chip(canvas, 70 + random() * 200, r * 0.9, r * 0.055, random);
      knob(canvas, r, ['#7FA2DC', '#234A8C', '#0D2145']);
      return;
    case 'tagine': {
      canvas.drawPath(round, ball(0, 0, r * 0.94, ['#F3B98E', '#C5673A', '#7B3314'], [0, 0.5, 1], 0.42));
      // A band of points and dots, painted by somebody who has done it many times.
      for (const [ring, n] of [[0.76, 22], [0.5, 15]] as const) {
        for (let i = 0; i < n; i++) {
          canvas.save();
          canvas.rotate((i * 360) / n + random() * 2, 0, 0);
          canvas.drawPath(pathOf(`M${r * (ring - 0.07)} ${-r * 0.06}L${r * (ring + 0.07)} 0L${r * (ring - 0.07)} ${r * 0.06}`), ink('#FBEFD6', 0.92, r * 0.028));
          canvas.drawCircle(r * (ring + 0.11), r * 0.1, r * 0.018, ink('#1F4F6B'));
          canvas.restore();
        }
        canvas.drawCircle(0, 0, r * (ring - 0.1), ink('#1F4F6B', 0.9, r * 0.03));
      }
      canvas.drawCircle(0, 0, r * 0.3, wash(-r * 0.3, -r * 0.3, r * 0.3, r * 0.3, ['rgba(255,220,190,0.55)', 'rgba(70,20,4,0.6)']));
      knob(canvas, r, ['#F7C49C', '#B9592C', '#5F2610'], 0.19);
      canvas.drawCircle(0, 0, r * 0.08, ink('#3E1608', 0.85));
      return;
    }
    case 'bowl': {
      // Nothing to cook: it sits under a clean tea towel, tied on.
      const cloth = blob(0, 0, r * 1.03, random, 0.045, 17);
      canvas.save();
      canvas.translate(r * 0.03, r * 0.08);
      canvas.drawPath(cloth, soft('#000000', 0.4, r * 0.06));
      canvas.restore();
      canvas.drawPath(cloth, ink('#FBF8EF'));
      inside(canvas, cloth, () => {
        canvas.save();
        canvas.rotate(14, 0, 0);
        for (let d = -r * 1.2; d < r * 1.2; d += r * 0.3) {
          canvas.drawRect(rect(d, -r * 1.3, r * 0.15, r * 2.6), ink('#B3202A', 0.42));
          canvas.drawRect(rect(-r * 1.3, d, r * 2.6, r * 0.15), ink('#B3202A', 0.42));
        }
        canvas.restore();
        grain(canvas, 'fine', -r * 1.1, -r * 1.1, r * 2.2, r * 2.2, 0.5, { seed: 5 });
        // Drawn tight over the rim, and dipping a little in the middle.
        canvas.drawCircle(0, 0, r * 0.86, wash(-r, -r, r, r, ['rgba(60,30,10,0.05)', 'rgba(60,30,10,0.5)', 'rgba(60,30,10,0.1)'], undefined, r * 0.05));
        canvas.drawCircle(r * 0.08, r * 0.1, r * 0.6, soft('#4A2A12', 0.16, r * 0.16));
        for (let i = 0; i < 16; i++) {
          const [[x0, y0], [x1, y1]] = [at(i * 22.5 + random() * 9, r * 0.88), at(i * 22.5 + random() * 9, r * 1.06)];
          canvas.drawLine(x0, y0, x1, y1, ink('#6B4A2A', 0.4, r * 0.035));
        }
      });
      return;
    }
    case 'dish':
    case 'tin': {
      // Foil, pressed on in a hurry and used at least once before.
      const [w, h] = [r * 2.3, r * 1.68];
      const edge: string[] = [];
      const crimp = (x: number, y: number) => edge.push(`${(x + (random() - 0.5) * r * 0.08).toFixed(2)} ${(y + (random() - 0.5) * r * 0.08).toFixed(2)}`);
      for (let i = 0; i < 16; i++) crimp(-w / 2 + (w * i) / 16, -h / 2);
      for (let i = 0; i < 11; i++) crimp(w / 2, -h / 2 + (h * i) / 11);
      for (let i = 0; i < 16; i++) crimp(w / 2 - (w * i) / 16, h / 2);
      for (let i = 0; i < 11; i++) crimp(-w / 2, h / 2 - (h * i) / 11);
      const foil = pathOf(`M${edge.join('L')}Z`);
      canvas.save();
      canvas.translate(r * 0.04, r * 0.09);
      canvas.drawPath(foil, soft('#000000', 0.45, r * 0.05));
      canvas.restore();
      canvas.drawPath(foil, wash(-w / 2, -h / 2, w / 2, h / 2, ['#F8FAFB', '#C4CACE', '#E3E7E9', '#A2A9AE', '#D5DADD']));
      inside(canvas, foil, () => {
        for (let i = 0; i < 46; i++) {
          const [x, y] = [(random() - 0.5) * w, (random() - 0.5) * h];
          const [a, b] = [random() * 360, r * (0.12 + random() * 0.3)];
          const [[x1, y1], [x2, y2]] = [at(a, b), at(a + 40 + random() * 70, b * (0.5 + random() * 0.7))];
          canvas.drawPath(pathOf(`M${x} ${y}l${x1} ${y1}L${x + x2} ${y + y2}Z`), ink(random() > 0.48 ? '#FFFFFF' : '#5E666C', 0.1 + random() * 0.26));
        }
        canvas.drawPath(rounded(w * 0.86, h * 0.8, r * 0.16), wash(-w / 2, -h / 2, w / 2, h / 2, ['rgba(255,255,255,0.9)', 'rgba(70,78,84,0.7)', 'rgba(255,255,255,0.6)'], undefined, r * 0.035));
      });
      return;
    }
    default:
  }
}

/** What each is from a little way off, for until it is painted. */
const TONE: Record<Vessel, string> = {
  steel: '#B7BDC1', copper: '#BC7240', skillet: '#8C8F8A', wok: '#8C8F8A', volcano: '#DB6A30', teal: '#33807A',
  enamel: '#DCD9D0', tagine: '#B4613A', bowl: '#E2C0B6', dish: '#C4CACE', tin: '#C4CACE',
};

/** A sheet no larger than what is on it, and where it goes on a pan `size` square. */
export interface Part {
  sheet: Sheet;
  x: number;
  y: number;
  stand: Stand;
}

export interface PanParts {
  /** With its lid on, as it waits. */
  shut(): Part;
  /** With the lid off: the pan, and then what is in it. */
  open(): [Part, Part];
  lid(): Sheet;
}

/** How far a pan and its shadow go from the middle, in radii, each way, before it is turned: corners of boxes, and rounds. */
interface Reach {
  boxes: [x0: number, y0: number, x1: number, y1: number][];
  round: number;
}
const LONG: Reach = { boxes: [[0.8, -0.34, 2.24, 0.48]], round: 1.2 };
const EARS: Reach = { boxes: [[-1.5, -0.5, 1.52, 0.74]], round: 1.2 };
const REACH: Record<Vessel, Reach> = {
  steel: LONG, copper: LONG, skillet: LONG, wok: LONG, volcano: EARS, teal: EARS, enamel: EARS,
  tagine: { boxes: [], round: 1.2 }, bowl: { boxes: [], round: 1.34 },
  dish: { boxes: [[-1.5, -1.05, 1.55, 1.24]], round: 0 }, tin: { boxes: [[-1.5, -1.05, 1.55, 1.24]], round: 0 },
};
/** The shadow of a round pan falls this far off its middle. */
const FALL = [0.07, 0.18] as const;

/** A dish in its pan, `size` across. Nothing is painted until it is shown. */
export function panParts(id: string, vessel: Vessel, turn: number, food: Food, name: string, size: number): PanParts {
  const r = size / 2;
  const wide = SQUARE.has(vessel);
  // No two trays are covered the same way.
  const fold = wide ? choose(`foil ${id}`, 6) : 0;
  const lean = wide ? [-6, 4, -2, 7, -4, 2][fold] : turn;
  // Oven dishes are longer than they are deep: brought in to the same room.
  const [sx, sy] = wide ? [0.88 - (fold % 3) * 0.05, 0.88 - (fold % 2) * 0.06] : [1, 1];
  const about = (canvas: SkCanvas, body: () => void, lids = false) => {
    canvas.save();
    canvas.translate(r, r);
    canvas.rotate(lids && !wide ? turn * 0.2 : lean, 0, 0);
    canvas.scale(sx, sy);
    body();
    canvas.restore();
  };
  const seen = vessel === 'skillet' || vessel === 'wok';
  const stand = (x: number, y: number, colour: string): Stand => (
    wide ? { x: -x, y: size * 0.12 - y, w: size, h: size * 0.76, colour, radius: r * 0.3 } : { x: -x, y: -y, w: size, h: size, colour, radius: r }
  );
  /** Cut to what is on it, in whole points. */
  const cut = (key: string, [x0, y0, x1, y1]: readonly number[], colour: string, draw: (canvas: SkCanvas) => void): Part => {
    const [x, y] = [Math.floor(r + x0 * r), Math.floor(r + y0 * r)];
    const sheet = drawSheet(key, Math.ceil(r + x1 * r) - x, Math.ceil(r + y1 * r) - y, (canvas) => {
      canvas.translate(-x, -y);
      draw(canvas);
    }, { density: 3 });
    return { sheet, x, y, stand: stand(x, y, colour) };
  };
  const whole = () => {
    const { boxes, round } = REACH[vessel];
    const [fx, fy] = turned(FALL[0], FALL[1], lean);
    const points = boxes.flatMap(([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => turned(x * sx, y * sy, lean)));
    if (round > 0) points.push([Math.min(-1.02, fx - round), Math.min(-1.02, fy - round)], [Math.max(1.02, fx + round), Math.max(1.02, fy + round)]);
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const what = `${vessel}-${lean}-${size}`;
  return {
    shut: () => cut(`pan-shut-${what}${seen ? `-${name}` : ''}`, whole(), TONE[vessel], (canvas) => {
      const random = seededFrom(`${vessel} ${lean}`);
      about(canvas, () => {
        drawBody(canvas, vessel, r, random);
        if (seen) fill(canvas, vessel, r, food, seededFrom(name));
      });
      about(canvas, () => drawLid(canvas, vessel, r, random), !wide);
    }),
    // Two, so that neither takes long, and one pan does for whatever is cooked in it.
    open: () => [
      cut(`pan-body-${what}`, whole(), food.base[1], (canvas) => about(canvas, () => drawBody(canvas, vessel, r, seededFrom(`${vessel} ${lean}`)))),
      cut(`pan-food-${what}-${name}`, wide ? [-1.04, -0.86, 1.04, 0.86] : [-0.93, -0.93, 0.93, 0.93], food.base[1], (canvas) => about(canvas, () => fill(canvas, vessel, r, food, seededFrom(name)))),
    ],
    lid: () => drawSheet(`pan-lid-${what}`, size, size, (canvas) => {
      const random = seededFrom(`${vessel} ${lean}`);
      about(canvas, () => drawLid(canvas, vessel, r, random), !wide);
    }, { pad: Math.ceil(r * (vessel === 'bowl' ? 0.36 : wide ? 0.2 : 0.02)), density: 3 }),
  };
}

const turned = (x: number, y: number, by: number): [number, number] => {
  const [cos, sin] = at(by, 1);
  return [x * cos - y * sin, x * sin + y * cos];
};

/** A spoonful on its way from the pan to the plate. */
export const helpingSheet = (name: string, food: Food, size: number): Sheet =>
  drawSheet(`helping-${name}-${size}`, size, size, (canvas) => {
    drawFood(canvas, size / 2, size / 2, size / 2, food, seededFrom(name));
  }, { density: 3 });
