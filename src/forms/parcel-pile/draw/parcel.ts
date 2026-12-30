import { BlendMode, type SkCanvas, type SkPath } from '@shopify/react-native-skia';

import { C } from '../palette';
import { randomFrom } from '../seed';
import { blurred, cast, castSquare, clipped, crease, drawSheet, gradient, grain, packed, paintOf, pathOf, rect, twine, uncovered, type Sheet } from './brush';
import { layPaper, paperAt, sheen } from './papers';

/** Brown paper: fibres, the faint ribbing of the roll it came off, and where it has been handled. */
function kraft(canvas: SkCanvas, w: number, h: number, seed: number, tone = 0) {
  const [light, mid, dark] = [[C.kraftLight, C.kraft, '#AD804B'], ['#E2C08E', '#CDA36C', '#B38852'], ['#D5AE77', '#BB8E57', '#9F7341']][tone % 3];
  canvas.drawRect(rect(-6, -6, w + 12, h + 12), gradient([0, 0], [w * 0.5, h * 1.25], [light, mid, dark], [0, 0.42, 1]));
  grain(canvas, w, h, 'fibre', 3, 0.3, { seed, contrast: 2.2 });
  grain(canvas, w, h, 'streak', 1.1, 0.1, { seed: seed + 4, contrast: 1.8 });
  grain(canvas, w, h, 'blotch', 1.1, 0.3, { seed: seed + 9, contrast: 2.2 });
  // Longer fibres, light and dark.
  const random = randomFrom(seed + 1);
  const fibres = ['', ''];
  for (let i = 0; i < (w * h) / 420; i++) {
    const [x, y, turn] = [random() * w, random() * h, random() * 3];
    const long = 1.5 + random() * 3;
    fibres[i % 3 ? 0 : 1] += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(turn) * long).toFixed(1)} ${(Math.sin(turn) * long * 0.5).toFixed(1)}`;
  }
  canvas.drawPath(pathOf(fibres[0]), paintOf('#6B4517', 0.22, 0.45));
  canvas.drawPath(pathOf(fibres[1]), paintOf('#FFF0CF', 0.22, 0.45));
}

/** What every side of a box gets: the lit edge, the one in shade, and the weight of what is on top of it. */
function edges(canvas: SkCanvas, shape: SkPath, w: number, h: number) {
  canvas.drawRect(rect(-4, -4, w + 8, 11), gradient([0, 0], [0, 7], ['rgba(45,24,4,0.42)', 'rgba(45,24,4,0)']));
  canvas.drawRect(rect(-4, h - 9, w + 8, 12), gradient([0, h - 9], [0, h], ['rgba(45,24,4,0)', 'rgba(45,24,4,0.34)']));
  canvas.save();
  canvas.translate(0.9, 1);
  canvas.drawPath(shape, paintOf('#FFF1CE', 0.5, 1.3));
  canvas.restore();
  canvas.drawPath(shape, paintOf('#4A2C0C', 0.55, 0.9));
}

/** Brown gummed tape: a strip with a shine down it, torn across at the end. */
function tape(canvas: SkCanvas, x: number, y: number, w: number, h: number, seed: number) {
  const random = randomFrom(seed);
  let torn = '';
  const steps = Math.round(w / 2.6);
  for (let i = 0; i <= steps; i++) torn += `L${(x + w - (w * i) / steps).toFixed(1)} ${(y + h + (random() - 0.5) * 3.6).toFixed(1)}`;
  const shape = pathOf(`M${x} ${y}H${x + w}${torn}Z`);
  cast(canvas, shape, 0.6, 1, 0.8, 0.35);
  canvas.drawPath(shape, gradient([x, y], [x + w, y], ['#B98748', '#D9AE72', '#C08E50', '#A9783E'], [0, 0.32, 0.55, 1]));
  clipped(canvas, shape, () => {
    // Wrinkles where it did not go down flat, and the light along it.
    for (let i = 0; i < 4; i++) {
      const at = y + h * (0.12 + random() * 0.8);
      canvas.drawLine(x, at, x + w * (0.4 + random() * 0.6), at + (random() - 0.5) * 5, paintOf('#FFFFFF', 0.3, 0.7));
    }
    canvas.drawRect(rect(x + w * 0.24, y, w * 0.11, h + 4), paintOf('#FFFFFF', 0.36));
    canvas.drawRect(rect(x + w * 0.4, y, w * 0.05, h + 4), paintOf('#FFFFFF', 0.18));
  });
  canvas.drawPath(shape, paintOf('#6B4517', 0.4, 0.6));
}

/** As tall as any but the largest: the others are this one, pressed a little. */
export const BOX_H = 92;

/**
 * One parcel seen end-on in its pile. There is one of each kind, and it is
 * stretched to every parcel of that kind; what would show it (`boxTrims`) is
 * laid on after.
 */
export function boxSheet(w: number, kind: number): Sheet {
  const h = BOX_H;
  return drawSheet(`box-${w}-${kind}`, w, h, (canvas) => {
    const shape = pathOf(packed(w, h, w + h * 3 + kind * 17));
    castSquare(canvas, w, h, 2.2, 3, 4, 3.4, 0.55);
    clipped(canvas, shape, () => {
      kraft(canvas, w, h, 3 + kind * 7 + (w % 5), kind);
      if (kind === 1) {
        // A cardboard box: the flaps meet along the middle.
        canvas.drawRect(rect(0, 5.2, w, 0.9), paintOf('#4A2C0C', 0.4));
        canvas.drawRect(rect(0, 6.1, w, 0.8), paintOf('#FFF1CE', 0.35));
      } else if (kind === 2) {
        // The end of a parcel: the paper folded in from each side to a point.
        crease(canvas, `M0 0L${h * 0.52} ${h * 0.5}L0 ${h}`, 0.75);
        crease(canvas, `M${h * 0.52} ${h * 0.5}C${w * 0.4} ${h * 0.53} ${w * 0.7} ${h * 0.47} ${w} ${h * 0.5}`, 0.45);
        crease(canvas, `M${w * 0.44} 0C${w * 0.45} ${h * 0.3} ${w * 0.42} ${h * 0.4} ${w * 0.46} ${h * 0.5}`, 0.4);
      } else {
        crease(canvas, `M${w * 0.18} ${h}C${w * 0.2} ${h * 0.7} ${w * 0.13} ${h * 0.4} ${w * 0.15} 0`, 0.45);
        crease(canvas, `M0 ${h * 0.82}C${w * 0.1} ${h * 0.8} ${w * 0.26} ${h * 0.92} ${w * 0.38} ${h * 0.86}`, 0.5);
      }
      edges(canvas, shape, w, h);
    });
  }, { pad: 12, density: 2, stand: { colour: C.kraft, radius: 2 } });
}

export interface Trim {
  sheet: Sheet;
  x: number;
  y: number;
}

/** What is on a parcel of this kind, at its own size whatever the parcel's. */
export function boxTrims(w: number, h: number, kind: number): Trim[] {
  if (kind === 0) return [{ sheet: stringSheet(h), x: w - 83 - STRING / 2, y: 0 }];
  if (kind !== 1) return [];
  const join = { sheet: tapeSheet(), x: w - 122, y: 0 };
  return w > 270 ? [join, { sheet: thisWayUpSheet(), x: w - 118, y: h - 22 }] : [join];
}

const STRING = 12;
/** String goes round the outside, and dents the paper where it turns the corner. */
function stringSheet(h: number): Sheet {
  return drawSheet(`string-${h}`, STRING, h, (canvas) => {
    const x = STRING / 2;
    canvas.drawPath(pathOf(`M${x - 4} 0Q${x} 4 ${x + 5} 0ZM${x - 4} ${h}Q${x} ${h - 4} ${x + 5} ${h}Z`), paintOf('#4A2C0C', 0.5));
    twine(canvas, `M${x} -0.6C${x + 1.4} ${h * 0.3} ${x - 1.2} ${h * 0.7} ${x + 0.4} ${h + 0.4}`);
  }, { pad: 3 });
}

/** Over the join, and in the same shade as it is. */
const tapeSheet = (): Sheet =>
  drawSheet('tape', 27, 16, (canvas) => {
    canvas.clipRect(rect(-4, 0, 36, 24), 1, true);
    tape(canvas, 0, -3, 27, 17, 361);
    canvas.drawRect(rect(0, 0, 27, 7), gradient([0, 0], [0, 7], ['rgba(45,24,4,0.42)', 'rgba(45,24,4,0)']));
    canvas.drawRect(rect(0, 0.4, 27, 1.2), paintOf('#FFF1CE', 0.5));
    canvas.drawRect(rect(0, 0, 27, 0.45), paintOf('#4A2C0C', 0.55));
  }, { pad: 4 });

const thisWayUpSheet = (): Sheet =>
  drawSheet('this-way-up', 27, 18, (canvas) => {
    canvas.translate(4, 2);
    canvas.drawPath(pathOf('M0 11V4H-3L2.5 -2L8 4H5V11ZM13 11V4H10L15.5 -2L21 4H18V11ZM-4 13.4H22V14.8H-4Z'), paintOf('#4A2C0C', 0.36));
  }, { pad: 1 });

export const FLAT_H = 40;

/** A box nobody has made up yet: card lying flat, its corrugations showing along the edge. */
export function flatSheet(w: number, kind: number): Sheet {
  const h = FLAT_H;
  return drawSheet(`flat-${w}-${kind}`, w, h, (canvas) => {
    const slot = w * (0.3 + kind * 0.16);
    const shape = pathOf(`M1 1.4L${slot} 0.6V5h5V0.5L${w - 1} 1.2L${w} ${h - 1}L${slot + 40} ${h}V${h - 4}h-5V${h}L0.4 ${h - 0.6}Z`);
    cast(canvas, shape, 2, 3, 2.4, 0.5);
    clipped(canvas, shape, () => {
      canvas.drawRect(rect(0, 0, w, h), gradient([0, 0], [w * 0.4, h * 1.4], ['#B7AE96', '#A39A82', '#8C846E']));
      grain(canvas, w, h, 'fibre', 2.5, 0.2, { seed: 20 + kind, contrast: 2 });
      for (let x = 3; x < w; x += 5.4) canvas.drawLine(x, 0, x, h, paintOf(x % 2 > 1 ? '#5E573F' : '#FFFDF0', 0.09, 0.8));
      let wave = 'M0 3';
      for (let x = 0; x < w; x += 6) wave += `q1.5 -3 3 0t3 0`;
      canvas.drawRect(rect(0, 0, w, 5), paintOf('#6D654E', 0.8));
      canvas.drawPath(pathOf(wave), paintOf('#D9D0B6', 1, 1));
      canvas.drawRect(rect(0, 4.8, w, 0.9), paintOf('#FFFDF0', 0.4));
      canvas.drawRect(rect(0, h - 4, w, 5), gradient([0, h - 4], [0, h], ['rgba(30,25,10,0)', 'rgba(30,25,10,0.4)']));
    });
  }, { pad: 8, stand: { colour: '#A39A82' } });
}

/** A length of a person's paper, as large as any parcel, to be pulled across one. */
export function wrapSheet(paper: number, w: number, h: number): Sheet {
  return drawSheet(`wrap-${paper}-${w}-${h}`, w, h, (canvas) => {
    layPaper(canvas, w, h, paper, { from: 2, scale: 1.12 });
  }, { opaque: true, density: 2, stand: { colour: paperAt(paper).ground } });
}

/** The leading edge of the paper: it turns back on itself and shows its white side. */
export function curlSheet(paper: number): Sheet {
  const [w, h] = [8, BOX_H];
  return drawSheet(`curl-${paper}`, w, h, (canvas) => {
    const roll = pathOf(`M2 0C-1.4 ${h * 0.3} 3.6 ${h * 0.62} 0.6 ${h}H${w - 1}C${w + 1.6} ${h * 0.66} ${w - 2.4} ${h * 0.34} ${w} 0Z`);
    canvas.save();
    canvas.translate(-3, 1.5);
    canvas.drawPath(roll, blurred(paintOf('#1E0F02', 0.6), 2.6));
    canvas.restore();
    canvas.drawPath(roll, gradient([0, 0], [w, 0], ['#A79E8B', '#FBF7EC', '#E9E1CF', '#AFA58E'], [0, 0.3, 0.6, 1]));
    canvas.drawPath(roll, paintOf(paperAt(paper).deep, 0.5, 0.6));
  }, { pad: 8, rank: 2 });
}

/** Perforations: a row of half circles bitten out of every side. */
function perforated(w: number, h: number, bite: number): string {
  const [across, down] = [Math.round(w / (bite * 3)), Math.round(h / (bite * 3))];
  const [dx, dy] = [w / across, h / down];
  const flat = (step: number) => ((step - bite * 2) / 2).toFixed(2);
  const arc = (x: number, y: number) => `a${bite} ${bite} 0 0 0 ${x} ${y}`;
  const b = bite * 2;
  return (
    'M0 0' +
    `h${flat(dx)}${arc(b, 0)}h${flat(dx)}`.repeat(across) +
    `v${flat(dy)}${arc(0, b)}v${flat(dy)}`.repeat(down) +
    `h-${flat(dx)}${arc(-b, 0)}h-${flat(dx)}`.repeat(across) +
    `v-${flat(dy)}${arc(0, -b)}v-${flat(dy)}`.repeat(down) +
    'Z'
  );
}

/** A postage stamp cut from the person's paper, with a panel for what it might cost. */
export function stampSheet(paper: number, w: number, h: number): Sheet {
  return drawSheet(`stamp-${paper}-${w}-${h}`, w, h, (canvas) => {
    const shape = pathOf(perforated(w, h, w * 0.033));
    cast(canvas, shape, 0.8, 1.4, 1, 0.5);
    canvas.drawPath(shape, paintOf('#FBF7EA'));
    const m = w * 0.085;
    const inner = pathOf(`M${m} ${m}H${w - m}V${h - m}H${m}Z`);
    clipped(canvas, inner, () => {
      layPaper(canvas, w, h, paper, { scale: w / 60, from: 1 });
      const y = h * 0.52;
      canvas.drawRect(rect(0, y, w, h - y), paintOf('#FBF7EA'));
      canvas.drawRect(rect(0, y, w, w * 0.022), paintOf(paperAt(paper).deep));
      canvas.drawRect(rect(0, y + w * 0.05, w, w * 0.01), paintOf(paperAt(paper).deep, 0.7));
    });
    canvas.drawPath(inner, paintOf(paperAt(paper).deep, 0.75, 0.6));
    clipped(canvas, shape, () => canvas.drawRect(rect(0, 0, w, h), gradient([0, 0], [w, h], ['rgba(255,255,255,0.18)', 'rgba(60,40,10,0.14)'])));
  }, { pad: 4, density: 3, stand: { colour: '#FBF7EA' } });
}

/** A gummed label: cream paper with clipped corners and two red rules round it. */
export function gumSheet(w: number, h: number, cut = 5): Sheet {
  return drawSheet(`gum-${w}-${h}-${cut}`, w, h, (canvas) => {
    const line = (m: number) => {
      const c = cut * (1 - m / 40);
      return pathOf(`M${m + c} ${m}H${w - m - c}L${w - m} ${m + c}V${h - m - c}L${w - m - c} ${h - m}H${m + c}L${m} ${h - m - c}V${m + c}Z`);
    };
    const shape = line(0);
    // As much of a corner as is cut off.
    castSquare(canvas, w, h, cut * 1.7, 0.8, 1.6, 1.4, 0.42);
    canvas.drawPath(shape, gradient([0, 0], [w * 0.4, h], ['#FFFAEC', C.gum, '#E9DCBC']));
    clipped(canvas, shape, () => {
      if (h > 100) grain(canvas, w, h, 'fibre', 2, 0.22, { seed: 31 });
      else grain(canvas, w, h, 'tooth', 3.5, 0.22, { seed: 31 });
      grain(canvas, w, h, 'blotch', 1.3, 0.2, { seed: 8 });
    });
    const inset = h < 40 ? 2.2 : 5;
    canvas.drawPath(line(inset), paintOf(C.red, 0.9, h < 40 ? 0.9 : 1.6));
    if (h >= 40) canvas.drawPath(line(inset + 3.2), paintOf(C.red, 0.7, 0.6));
  }, { pad: 5, density: h > 100 ? 2 : 3, stand: { colour: C.gum } });
}

/** A scrap cut with pinking shears: of somebody's paper, or of plain brown (`null`) for all of them. */
export function swatchSheet(paper: number | null, size: number): Sheet {
  return drawSheet(`swatch-${paper}-${size}`, size, size, (canvas) => {
    const teeth = 9;
    const step = size / teeth;
    const bite = step * 0.42;
    const along = (dx: number, dy: number, ix: number, iy: number) =>
      `l${dx / 2 + ix} ${dy / 2 + iy}l${dx / 2 - ix} ${dy / 2 - iy}`.repeat(teeth);
    const shape = pathOf(`M0 0${along(step, 0, 0, bite)}${along(0, step, -bite, 0)}${along(-step, 0, 0, -bite)}${along(0, -step, bite, 0)}Z`);
    cast(canvas, shape, 1.4, 2.4, 1.6, 0.6);
    clipped(canvas, shape, () => {
      if (paper === null) kraft(canvas, size, size, 5);
      else layPaper(canvas, size, size, paper, { from: 3 });
      canvas.drawRect(rect(0, 0, size, size), gradient([0, 0], [size, size], ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.18)']));
      crease(canvas, `M0 ${size * 0.55}Q${size * 0.5} ${size * 0.47} ${size} ${size * 0.52}`, 0.6);
    });
  }, { pad: 6, density: 3, rank: 0, stand: { colour: paper === null ? C.kraft : paperAt(paper).ground } });
}

/** The top of a parcel: brown paper folded over at the ends and tied both ways, with a proper bow. What is `covered` always is, at this size. Its shadow is the front's own: so large a blur costs more than the rest of it. */
export function lidSheet(w: number, h: number, covered: SkPath): Sheet {
  return drawSheet(`lid-${w}-${h}`, w, h, (canvas) => uncovered(canvas, covered, () => {
    const shape = pathOf(packed(w, h, 41, 1.4, 5));
    clipped(canvas, shape, () => {
      kraft(canvas, w, h, 12);
      crease(canvas, `M0 ${h * 0.31}C${w * 0.3} ${h * 0.3} ${w * 0.7} ${h * 0.325} ${w} ${h * 0.31}`, 0.9);
      crease(canvas, `M${w * 0.69} 0C${w * 0.68} ${h * 0.4} ${w * 0.7} ${h * 0.7} ${w * 0.685} ${h}`, 0.8);
      crease(canvas, `M${w} ${h * 0.02}L${w * 0.86} ${h * 0.12}L${w * 0.69} ${h * 0.1}`, 0.6);
      crease(canvas, `M0 ${h * 0.94}C${w * 0.2} ${h * 0.93} ${w * 0.3} ${h * 0.985} ${w * 0.52} ${h * 0.97}`, 0.7);
      crease(canvas, `M${w * 0.4} 0C${w * 0.38} ${h * 0.05} ${w * 0.43} ${h * 0.08} ${w * 0.39} ${h * 0.13}`, 0.6);
      canvas.save();
      canvas.translate(1.2, 1.3);
      canvas.drawPath(shape, paintOf('#FFF1CE', 0.55, 2));
      canvas.restore();
      canvas.drawPath(shape, paintOf('#4A2C0C', 0.5, 1.4));
      const vignette = gradient([w * 0.4, 0], [w, h], ['rgba(45,24,4,0)', 'rgba(45,24,4,0.26)']);
      vignette.setBlendMode(BlendMode.Multiply);
      canvas.drawRect(rect(0, 0, w, h), vignette);
    });
    const [x, y] = [KNOT.x, KNOT.y];
    twine(canvas, `M-0.5 ${y + 3}C${x * 0.5} ${y + 1.5} ${x * 0.8} ${y - 1} ${x} ${y}C${w * 0.5} ${y + 3} ${w * 0.8} ${y - 2} ${w + 0.5} ${y + 1}`, 3);
    twine(canvas, `M${x - 1} -0.5C${x + 2} ${y * 0.4} ${x - 1} ${y * 0.8} ${x} ${y}C${x + 3} ${h * 0.4} ${x - 2} ${h * 0.75} ${x + 1} ${h + 0.5}`, 3);
    stringBow(canvas, x, y, 1);
  }), { pad: 4, density: 2, rank: 0, stand: { colour: C.kraft, radius: 4 } });
}
/** Where the string crosses on the top of a parcel. */
export const KNOT = { x: 50, y: 50 };

/** A bow in string: two loops that hang, two ends that fray, and the turn that holds them. */
export function stringBow(canvas: SkCanvas, x: number, y: number, scale: number) {
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(scale, scale);
  twine(canvas, 'M0 0C-7 9 -17 15 -21 27', 2.6);
  twine(canvas, 'M1 0C9 7 12 18 23 23', 2.6);
  for (const [ex, ey, turn] of [[-21, 27, 1.9], [23, 23, 0.6]] as const) {
    for (const spread of [-0.45, -0.1, 0.3]) {
      canvas.drawLine(ex, ey, ex + Math.cos(turn + spread) * 5, ey + Math.sin(turn + spread) * 5, paintOf('#EADCB8', 1, 0.8));
    }
  }
  twine(canvas, 'M0 0C-9 -15 -31 -19 -32 -6C-32 5 -12 5 0 1', 2.6);
  twine(canvas, 'M0 0C8 -17 27 -23 31 -11C33 0 14 5 0 1', 2.6);
  // The knot itself: one turn over the other.
  canvas.drawPath(pathOf('M-5 -3.4C-2 -6 3.4 -5.6 5.4 -2.6C6.8 0.6 4 4.6 0 4.6C-4.4 4.6 -7 0 -5 -3.4Z'), blurred(paintOf('#1E0F02', 0.5), 1.4));
  twine(canvas, 'M-4 2.6C-2.6 -2.6 1.6 -4 4 -2.8', 3.4);
  twine(canvas, 'M-3 -2.6C0 -0.6 1.6 1.4 3.6 3', 3.2);
  canvas.restore();
}

/** What the franking machine left: a ring and five wavy lines, thin where the ink ran out. */
export function postmarkSheet(size: number): Sheet {
  const w = Math.round(size * 2.2);
  return drawSheet(`postmark-${size}`, w, size, (canvas) => {
    const r = size / 2;
    canvas.drawCircle(r, r, r - 1, paintOf('#23201C', 0.82, 1.5));
    canvas.drawCircle(r, r, r - 4.4, paintOf('#23201C', 0.7, 0.7));
    let waves = '';
    for (let i = 0; i < 5; i++) {
      const y = size * (0.2 + i * 0.15);
      waves += `M${size + 1} ${y}q${size * 0.12} -5 ${size * 0.24} 0t${size * 0.24} 0t${size * 0.24} 0t${size * 0.24} 0`;
    }
    canvas.drawPath(pathOf(waves), paintOf('#23201C', 0.75, 1.2));
  }, { pad: 2, density: 3 });
}

/** One side of a finished parcel, for the light to fall across the paper on it. */
export function glossSheet(w: number, h: number, paper: number): Sheet {
  return drawSheet(`gloss-${w}-${h}-${paper}`, w, h, (canvas) => {
    sheen(canvas, w, h, paperAt(paper).deep);
    crease(canvas, `M0 6Q${w * 0.5} 4.6 ${w} 6.4`, 0.6);
    canvas.drawRect(rect(0, h - 8, w, 8), gradient([0, h - 8], [0, h], ['rgba(0,0,0,0)', 'rgba(0,0,0,0.3)']));
  }, { rank: 2, density: 1.5 });
}
