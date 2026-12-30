import type { SkCanvas } from '@shopify/react-native-skia';

import { C } from '../palette';
import { blurred, cast, clipped, drawSheet, glow, gradient, grain, paintOf, pathOf, rect, twine, uncovered, type Sheet } from './brush';
import { layPaper, paperAt } from './papers';

/**
 * Boards and shelves hardly change along their length, so they are painted this
 * many times shorter than they are and drawn out again (`Stretched`).
 */
const LONG = 4;
const short = (length: number) => Math.ceil(length / LONG);

/** The painted back of the cupboard, smooth enough for few pixels: its boards are drawn over it. */
export const wallSheet = (w: number, h: number): Sheet =>
  drawSheet(`wall-${w}-${h}`, w, short(h), (canvas) => {
    canvas.scale(1, short(h) / h);
    canvas.drawRect(rect(0, 0, w, h), gradient([0, 0], [w * 0.3, h], ['#5B7B70', C.wall, C.wallDeep], [0, 0.4, 1]));
    canvas.drawRect(rect(0, 0, w, h), glow([w * 0.2, 0], h * 0.7, ['rgba(255,240,205,0.22)', 'rgba(255,240,205,0)']));
    // Brush marks, up and down.
    grain(canvas, w, h, 'brush', 1, 0.17, { seed: 6, contrast: 2 });
    canvas.drawRect(rect(0, 0, w, h), gradient([0, 0], [w, 0], ['rgba(10,22,18,0.28)', 'rgba(10,22,18,0)', 'rgba(10,22,18,0)', 'rgba(10,22,18,0.34)'], [0, 0.08, 0.86, 1]));
  }, { density: 1, opaque: true, rank: 0, stand: { colour: C.wall } });

function wood(canvas: SkCanvas, w: number, h: number, seed: number) {
  grain(canvas, w, h, 'wood', 2, 0.55, { seed, contrast: 2.3 });
  grain(canvas, w, h, 'streak', 2, 0.24, { seed: seed + 5, contrast: 2 });
}

/** A shelf: a sliver of its top, its front edge, and the shade under it. */
export const plankSheet = (w: number): Sheet =>
  drawSheet(`plank-${w}`, short(w), 17, (canvas) => {
    canvas.scale(short(w) / w, 1);
    canvas.drawRect(rect(-20, 14, w + 40, 26), gradient([0, 14], [0, 40], ['rgba(8,18,14,0.62)', 'rgba(8,18,14,0.2)', 'rgba(8,18,14,0)'], [0, 0.45, 1]));
    canvas.drawRect(rect(-20, 0, w + 40, 17), gradient([0, 0], [0, 17], ['#7A4F28', '#C99559', '#F0CC98', '#C08C52', '#A8743F', '#6E4724'], [0, 0.2, 0.27, 0.34, 0.85, 1]));
    canvas.save();
    canvas.clipRect(rect(-20, 0, w + 40, 17), 1, true);
    wood(canvas, w, 17, 12);
    canvas.drawRect(rect(-20, 4.2, w + 40, 0.8), paintOf('#FFEBC8', 0.7));
    canvas.restore();
  }, { pad: 24, density: 2, rank: 0, stand: { colour: '#B07E48' } });

/** From nothing to its darkest. */
const SHADE = [0.01, 0.056, 0.11, 0.217, 0.35, 0.47, 0.56, 0.56];

/** The worktop along the foot of a phone, or the upright of an iPad's cupboard door. */
export const worktopSheet = (w: number, h: number): Sheet =>
  drawSheet(`worktop-${w}-${h}`, short(w), h, (canvas) => {
    canvas.scale(short(w) / w, 1);
    // The shade it throws up the shelves. Drawn as it falls away: a blur would be drawn out with the board.
    canvas.drawRect(rect(-20, -20, w + 40, 21), gradient([0, -20], [0, 0], SHADE.map((alpha) => `rgba(10,21,17,${alpha})`), [0, 0.2, 0.3, 0.425, 0.55, 0.675, 0.8, 1]));
    canvas.save();
    canvas.clipRect(rect(-20, 0, w + 40, h + 20), 1, true);
    canvas.drawRect(rect(-20, 0, w + 40, h + 20), gradient([0, 0], [w * 0.2, h], ['#D8AA6E', '#C08D52', '#8F6034']));
    wood(canvas, w, h, 3);
    canvas.drawRect(rect(-20, 0, w + 40, 1.4), paintOf('#FFEBC8', 0.75));
    canvas.restore();
  }, { pad: 16, density: 2, rank: 0, stand: { colour: C.oak } });

export const postSheet = (h: number): Sheet =>
  drawSheet(`post-${h}`, 16, short(h), (canvas) => {
    canvas.scale(1, short(h) / h);
    canvas.drawRect(rect(-14, 0, 44, h), gradient([-14, 0], [30, 0], [0, 0.03, 0.12, 0.57, 0.556, 0.478, 0.378, 0.26].map((alpha) => `rgba(10,21,17,${alpha})`), [0, 0.205, 0.318, 0.682, 0.773, 0.864, 0.932, 1]));
    canvas.save();
    canvas.clipRect(rect(0, 0, 16, h), 1, true);
    canvas.drawRect(rect(0, 0, 16, h), gradient([0, 0], [16, 0], ['#8F6034', '#D8AA6E', '#C08D52', '#7A4F28'], [0, 0.2, 0.7, 1]));
    // The same wood, stood on end.
    canvas.rotate(90, 8, 8);
    grain(canvas, h, 16, 'wood', 2, 0.55, { seed: 8, contrast: 2.3 });
    canvas.restore();
  }, { pad: 14, density: 1.5, rank: 0, stand: { colour: C.oak } });

/** How far along a roll its tag is tied. */
export const TIE = 30;

/**
 * A roll of somebody's paper lying on their pile: the print going round it, its
 * loose edge, the card tube inside. A tag `tagW` wide lies over the most of it.
 */
export function rollSheet(paper: number, w: number, h: number, tagW: number): Sheet {
  const { ground, deep } = paperAt(paper);
  return drawSheet(`roll-${paper}-${w}-${h}-${tagW}`, w, h, (canvas) => {
    const [r, e] = [h / 2, h * 0.19];
    const tube = pathOf(`M${e} 0H${w - e}A${e} ${r} 0 0 1 ${w - e} ${h}H${e}A${e} ${r} 0 0 1 ${e} 0Z`);
    cast(canvas, tube, 3, 5, 4, 0.6);
    const under = pathOf(`M40 -20H${tagW - 4}V${h - 15}L40 ${h - 8}Z`);
    clipped(canvas, tube, () => uncovered(canvas, under, () => {
      layPaper(canvas, w, h, paper, { scale: 1.08, from: 5 });
      canvas.drawRect(rect(0, 0, w, h), gradient([0, 0], [0, h], ['rgba(0,0,0,0.3)', 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0.02)', 'rgba(0,0,0,0.24)', 'rgba(0,0,0,0.6)'], [0, 0.12, 0.27, 0.46, 0.72, 1]));
      // The loose end, lifting a little.
      const lip = pathOf(`M${w * 0.4} ${h * 0.7}C${w * 0.62} ${h * 0.6} ${w * 0.86} ${h * 0.73} ${w} ${h * 0.66}V${h * 0.73}C${w * 0.86} ${h * 0.82} ${w * 0.62} ${h * 0.7} ${w * 0.4} ${h * 0.7}Z`);
      cast(canvas, lip, 0, 2, 1.8, 0.7);
      canvas.drawPath(lip, gradient([0, h * 0.62], [0, h * 0.8], ['#FFFFFF', '#E4DCCB', '#B8AE98']));
    }));
    // The string its tag is tied on with.
    twine(canvas, `M${TIE} 0.5C${TIE - 5} ${h * 0.3} ${TIE - 5} ${h * 0.7} ${TIE} ${h - 0.5}`, 2);
    // The end: a wind or two of paper, the grey tube, and the dark down the middle.
    const oval = (k: number) => {
      const [x, a, b] = [w - e, e * k, r * k];
      return pathOf(`M${x - a} ${r}A${a} ${b} 0 1 1 ${x + a} ${r}A${a} ${b} 0 1 1 ${x - a} ${r}Z`);
    };
    canvas.drawPath(oval(1), gradient([w - e * 2, 0], [w, h], ['#FFFDF6', '#D9D1BE']));
    for (const k of [0.92, 0.85, 0.78]) canvas.drawPath(oval(k), paintOf(k === 0.85 ? ground : '#8C8371', 0.8, 0.6));
    canvas.drawPath(oval(0.71), gradient([w - e * 2, 0], [w, h], ['#B79B74', '#8A6E49']));
    canvas.drawPath(oval(0.5), gradient([w - e * 2, 0], [w, h], ['#1E160C', '#5A4630']));
    canvas.drawPath(oval(1), paintOf(deep, 0.6, 0.8));
  }, { pad: 14, stand: { colour: ground, radius: h * 0.2 } });
}

/**
 * A luggage tag, its hole at the left with a card washer round it, on a loop of
 * string that goes up `rise` and across `over` to whatever it is tied to.
 */
export function tagSheet(w: number, h: number, { rise = 0, over = 0, tone = 'manila' }: { rise?: number; over?: number; tone?: 'manila' | 'kraft' | 'cream' } = {}): Sheet {
  const [light, mid, dark] = { manila: ['#F8EBC6', C.manila, '#D9C188'], kraft: [C.kraftLight, C.kraft, '#A97C47'], cream: ['#FFFAEC', C.gum, '#E6D8B4'] }[tone];
  return drawSheet(`tag-${w}-${h}-${rise}-${over}-${tone}`, w, h, (canvas) => {
    const cut = Math.min(h * 0.27, 17);
    const shape = pathOf(`M${cut} 0.400C${w * 0.4} -0.400 ${w * 0.8} 0.600 ${w - 1.4} 0Q${w} 0.200 ${w} 1.600C${w + 0.5} ${h * 0.4} ${w - 0.4} ${h * 0.8} ${w} ${h - 1.4}Q${w - 0.2} ${h} ${w - 1.6} ${h}C${w * 0.7} ${h + 0.4} ${w * 0.3} ${h - 0.5} ${cut} ${h}L0 ${h - cut}V${cut}Z`);
    cast(canvas, shape, 2, 3.4, 2.8, 0.5);
    canvas.drawPath(shape, gradient([0, 0], [w * 0.5, h * 1.2], [light, mid, dark]));
    clipped(canvas, shape, () => {
      grain(canvas, w, h, 'tooth', 2.5, 0.36, { seed: 14, contrast: 2.3 });
      grain(canvas, w, h, 'blotch', 1.3, 0.26, { seed: 6, contrast: 2 });
      canvas.save();
      canvas.translate(0.9, 1);
      canvas.drawPath(shape, paintOf('#FFFFFF', 0.6, 1.2));
      canvas.restore();
    });
    canvas.drawPath(shape, paintOf('#6B4A1C', 0.6, 0.8));
    const [x, y, r] = [Math.min(17, h * 0.27), h / 2, Math.min(7.6, h * 0.14)];
    canvas.drawCircle(x + 0.4, y + 0.8, r, blurred(paintOf('#3A2208', 0.4), 0.7));
    canvas.drawCircle(x, y, r, gradient([x - r, y - r], [x + r, y + r], ['#D8503F', '#A32A20']));
    canvas.drawCircle(x, y, r, paintOf('#5E120C', 0.7, 0.6));
    canvas.drawCircle(x, y, r * 0.5, paintOf('#22150A'));
    canvas.drawCircle(x, y + 0.5, r * 0.5, paintOf('#F6B7A8', 0.6, 0.5));
    if (rise) {
      twine(canvas, `M${x} ${y}C${x - 6} ${y - rise * 0.62} ${x + over * 0.3} ${y - rise * 0.86} ${x + over} ${y - rise}`, 1.7);
      twine(canvas, `M${x + 1} ${y}C${x} ${y - rise * 0.5} ${x + over * 0.36} ${y - rise * 0.68} ${x + over + 1} ${y - rise}`, 1.7);
    }
  }, { pad: Math.max(8, rise + 4), stand: { colour: mid } });
}

/** A tab that is a wrapped thing: the first person's paper, with a panel to write on. */
export function wrappedTabSheet(paper: number, w: number, h: number): Sheet {
  return drawSheet(`tab-${paper}-${w}-${h}`, w, h, (canvas) => {
    const shape = pathOf(`M1.500 0H${w - 1}L${w} ${h - 1}Q${w - 0.5} ${h} ${w - 2} ${h}H2Q0 ${h} 0 ${h - 2}Z`);
    cast(canvas, shape, 2, 3.4, 2.8, 0.5);
    clipped(canvas, shape, () => {
      layPaper(canvas, w, h, paper, { from: 4 });
      canvas.drawRect(rect(0, 0, w, h), gradient([0, 0], [w * 0.6, h * 1.4], ['rgba(255,255,255,0.34)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.24)']));
    });
    const panel = pathOf(`M8 7.500H${w - 8}V${h - 7}H8Z`);
    cast(canvas, panel, 0.4, 1, 0.8, 0.4);
    canvas.drawPath(panel, gradient([0, 0], [w, h], ['#FFFAEC', '#EADDBD']));
    clipped(canvas, panel, () => grain(canvas, w, h, 'tooth', 2.5, 0.3, { seed: 22 }));
  }, { pad: 8, rank: 0, stand: { colour: paperAt(paper).ground } });
}

/** A ball of string, wound every way, with its end trailing off. */
export const ballSheet = (size: number): Sheet =>
  drawSheet(`ball-${size}`, size, size, (canvas) => {
    const r = size / 2;
    const k = size / 60;
    const ball = pathOf(`M0 ${r}A${r} ${r} 0 1 1 ${size} ${r}A${r} ${r} 0 1 1 0 ${r}Z`);
    canvas.drawOval(rect(size * 0.08, size * 0.9, size * 1.05, size * 0.16), blurred(paintOf('#1E0F02', 0.6), 3));
    canvas.drawPath(ball, glow([r * 0.65, r * 0.5], size * 0.95, ['#F6EACB', '#CDB27C', '#6E5328'], [0, 0.55, 1]));
    clipped(canvas, ball, () => {
      const wind = (turn: number, from: number, to: number, bend: number) => {
        canvas.save();
        canvas.rotate(turn, r, r);
        for (let y = from; y < to; y += 3.1) {
          const at = y * k;
          const d = `M${-2} ${at}Q${r} ${at + bend * k} ${size + 2} ${at}`;
          canvas.drawPath(pathOf(d), paintOf('#5F4720', 0.75, 3 * k));
          canvas.drawPath(pathOf(d), paintOf('#EBDCB4', 0.95, 2 * k));
          const twist = paintOf('#A08654', 0.7, 2 * k);
          canvas.drawPath(pathOf(`M${-2} ${at + 0.5}Q${r} ${at + bend * k + 0.5} ${size + 2} ${at + 0.5}`), twist);
          canvas.drawPath(pathOf(`M${-2} ${at - 0.5}Q${r} ${at + bend * k - 0.5} ${size + 2} ${at - 0.5}`), paintOf('#FFF6DC', 0.8, 0.9 * k));
        }
        canvas.restore();
      };
      wind(68, -10, 70, 14);
      wind(-34, 4, 34, 18);
      wind(14, 24, 50, 12);
      canvas.drawRect(rect(0, 0, size, size), glow([r * 0.6, r * 0.45], size, ['rgba(255,250,230,0.4)', 'rgba(255,250,230,0)', 'rgba(45,26,5,0.7)'], [0, 0.4, 1]));
    });
    twine(canvas, `M${size * 0.86} ${size * 0.76}C${size * 1.02} ${size * 0.98} ${size * 1.16} ${size * 0.82} ${size * 1.32} ${size * 0.96}`, 2 * k);
  }, { pad: 26, rank: 2 });

/** The good scissors, which are for paper only. */
export const scissorsSheet = (w: number): Sheet =>
  drawSheet(`scissors-${w}`, w, Math.round(w * 0.44), (canvas) => {
    canvas.scale(w / 140, w / 140);
    const blades = ['M57 27L136 17.500C139 17.500 139 20 136.500 21.500L62 38.500Z', 'M57 35L137 42C140 42.800 139.500 45 136 45.300L60 28Z'];
    const handle = (flip: boolean) =>
      flip
        ? 'M62 27C52 27 47 32 39 39C30 34 13 34 6 43C-1 53 8 63 24 61C38 59 45 50 50 42C55 38 60 37 64 36ZM37 45C35 52 28 56 21 56C12 56 8 50 13 45C19 39.500 32 39.500 37 45Z'
        : 'M62 36C52 36 47 31 39 24C30 29 13 28 6 18C0 8 9 -1 25 2C38 4 45 13 50 21C55 25 60 26 64 27ZM37 17C35 10 28 6.500 21 6.500C12 6.500 8 12 13 17C19 22.500 32 22.500 37 17Z';
    for (const [blade, flip] of [[blades[0], true], [blades[1], false]] as const) {
      const steel = pathOf(blade);
      const grip = pathOf(handle(flip));
      cast(canvas, steel, 2, 4, 2, 0.55);
      canvas.drawPath(steel, gradient([60, flip ? 18 : 30], [66, flip ? 38 : 46], ['#FFFFFF', '#C3CBD1', '#828C94']));
      canvas.drawPath(steel, paintOf('#4B545B', 0.7, 0.7));
      canvas.drawLine(66, flip ? 34 : 32.5, 132, flip ? 20.4 : 43.2, paintOf('#FFFFFF', 0.9, 0.7));
      cast(canvas, grip, 2, 4, 2, 0.5);
      canvas.drawPath(grip, gradient([10, flip ? 34 : 0], [30, flip ? 64 : 30], ['#FF9A5C', '#E8662A', '#A93F10']));
      canvas.drawPath(grip, paintOf('#7A2A06', 0.65, 0.8));
    }
    canvas.drawCircle(63, 31.6, 3.6, glow([61.800, 30.200], 5, ['#FFFFFF', '#9BA5AC', '#59636A']));
    canvas.drawLine(61, 33, 65, 30.2, paintOf('#30383D', 0.9, 0.9));
  }, { pad: 10, rank: 2 });
