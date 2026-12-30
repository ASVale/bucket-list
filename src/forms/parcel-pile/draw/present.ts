import type { SkCanvas, SkPath } from '@shopify/react-native-skia';

import type { WrappingPaper } from '../palette';
import type { GiftShape } from '../rows';
import { blurred, cast, clipped, crease, drawSheet, gradient, packed, paintOf, pathOf, uncovered, type Sheet } from './brush';
import { layPaper, paperAt, sheen } from './papers';

type Ribbon = WrappingPaper['ribbon'];

/** Satin, edge-lit: a band `size` wide lying flat, upright or across, with its shadow. */
function band(canvas: SkCanvas, ribbon: Ribbon, d: string, from: [number, number], to: [number, number]) {
  const [lit, mid, fold] = ribbon;
  const shape = pathOf(d);
  cast(canvas, shape, 1, 1.4, 1.6, 0.5);
  canvas.drawPath(shape, gradient(from, to, [fold, mid, lit, mid, mid, fold], [0, 0.14, 0.34, 0.56, 0.86, 1]));
}

/** Four bands of it, straight, for the parcel being wrapped. */
export function ribbonSheet(paper: number, w: number, h: number): Sheet {
  return drawSheet(`ribbon-${paper}-${w}-${h}`, w, h, (canvas) => {
    if (h > w) band(canvas, paperAt(paper).ribbon, `M0 0H${w}V${h}H0Z`, [0, 0], [w, 0]);
    else band(canvas, paperAt(paper).ribbon, `M0 0H${w}V${h}H0Z`, [0, 0], [0, h]);
  }, { pad: 4, density: 2 });
}

/**
 * A ribbon bow, drawn 100 by 78 with its knot at 50, 34. The loops are heavy:
 * they rise from the knot and fall at the ends, and one is always a bit larger.
 */
export function bow(canvas: SkCanvas, x: number, y: number, size: number, ribbon: Ribbon) {
  const [lit, mid, fold] = ribbon;
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(size / 100, size / 100);
  canvas.translate(-50, -34);
  const tails = [
    ['M47 36C42 47 32 55 21 72L30.500 69.500L35 77C41 62 50 51 53 38Z', [22, 70], [50, 40]],
    ['M53 36C56 48 66 57 80 68L70.500 70L69 78C58 67 50 54 47 38Z', [78, 70], [50, 40]],
  ] as const;
  const loops = [
    { out: 'M49 33C38 9 10 0 4.500 17C0 33 22 46 49 37Z', hole: 'M43 33C34 19 15 10 11.500 20C9 30 25 38 43 34.500Z', from: [4, 12], to: [48, 40] },
    { out: 'M51 33C61 6 92 2 96 20C99 37 76 45 51 37Z', hole: 'M57 33C65 17 86 12 89 22C91 32 74 38 57 34.500Z', from: [97, 10], to: [52, 42] },
  ] as const;
  const whole = pathOf(tails.map(([d]) => d).join('') + loops.map(({ out }) => out).join(''));
  cast(canvas, whole, 3, 5, 3.4, 0.5);
  for (const [d, from, to] of tails) {
    const shape = pathOf(d);
    canvas.drawPath(shape, gradient([...from], [...to], [mid, lit, mid, fold], [0, 0.3, 0.6, 1]));
    canvas.drawPath(shape, paintOf(fold, 0.7, 0.8));
  }
  for (const { out, hole, from, to } of loops) {
    const shape = pathOf(out);
    canvas.drawPath(shape, gradient([...from], [...to], [mid, lit, mid, fold], [0, 0.28, 0.66, 1]));
    // The inside of the loop, dark at the back and lit where it curls round.
    canvas.drawPath(pathOf(hole), gradient([...from], [...to], [mid, fold, fold], [0, 0.4, 1]));
    canvas.drawPath(pathOf(hole), paintOf(fold, 0.9, 0.9));
    canvas.drawPath(shape, paintOf(fold, 0.55, 0.8));
  }
  // Gathers, fanning from under the knot.
  canvas.drawPath(pathOf('M46 32C38 24 30 16 20 11M45 36C36 39 28 40 20 38M54 32C62 23 70 15 80 11M55 36C64 39 73 40 82 37'), paintOf(fold, 0.55, 1));
  canvas.drawPath(pathOf('M45 30C38 21 31 14 23 9.500M55 30C62 20 69 12.500 77 9'), paintOf(lit, 0.8, 0.9));
  const knot = pathOf('M44 27.500C47 25.500 53 25.500 56 27.500C58 32 58 37 56 41C52.500 43 47.500 43 44 41C42 37 42 32 44 27.500Z');
  cast(canvas, knot, 0.6, 1.6, 1.6, 0.55);
  canvas.drawPath(knot, gradient([43, 28], [57, 42], [lit, mid, fold], [0, 0.5, 1]));
  canvas.drawPath(pathOf('M47.500 27.500C46.500 32 46.800 37 48 41.500M52.500 27C53.600 32 53.200 37 52 42'), paintOf(fold, 0.6, 0.8));
  canvas.drawPath(knot, paintOf(fold, 0.7, 0.7));
  canvas.restore();
}

export function bowSheet(paper: number, size: number): Sheet {
  return drawSheet(`bow-${paper}-${size}`, size, Math.round(size * 0.78), (canvas) => {
    bow(canvas, size / 2, size * 0.34, size, paperAt(paper).ribbon);
  }, { pad: 8, density: 3 });
}

/** Room above for a bow. */
export const GIFT_PAD = 34;

/** Something wrapped, standing on its shelf. Its shape gives it away. */
export function giftSheet(shape: GiftShape, paper: number, w: number, h: number): Sheet {
  const { ground, deep, ribbon } = paperAt(paper);
  return drawSheet(`gift-${shape}-${paper}-${w}-${h}`, w, h, (canvas) => {
    const c = w / 2;
    const fill = (outline: string, more: () => void) => {
      const path = pathOf(outline);
      cast(canvas, path, 4, 4, 4.5, 0.55);
      clipped(canvas, path, () => {
        layPaper(canvas, w, h, paper, { scale: Math.max(1.05, w / 130), from: w % 7 });
        sheen(canvas, w, h, deep);
        more();
        canvas.save();
        canvas.translate(0.9, 1);
        canvas.drawPath(path, paintOf('#FFFFFF', 0.45, 1.3));
        canvas.restore();
      });
      canvas.drawPath(path, paintOf(deep, 0.85, 0.9));
    };
    const size = Math.min(84, Math.max(56, w * 0.5));

    if (shape === 'soft') {
      // Nothing stiff inside: it gives at the corners and is pulled in by the ribbon.
      const [top, foot] = [h * 0.12, h * 0.98];
      const pinch = h * 0.07;
      fill(
        `M${w * 0.05} ${top + 6}C${w * 0.12} ${top - 7} ${w * 0.36} ${top - 5} ${c} ${top + pinch}` +
        `C${w * 0.64} ${top - 6} ${w * 0.9} ${top - 6} ${w * 0.96} ${top + 7}C${w * 1.01} ${h * 0.4} ${w * 0.985} ${h * 0.7} ${w * 0.97} ${foot - 5}` +
        `C${w * 0.86} ${foot + 2} ${w * 0.62} ${foot + 1} ${c} ${foot - pinch * 0.4}C${w * 0.36} ${foot + 2} ${w * 0.12} ${foot + 2} ${w * 0.03} ${foot - 6}` +
        `C${-w * 0.005} ${h * 0.7} ${w * 0.01} ${h * 0.36} ${w * 0.05} ${top + 6}Z`,
        () => {
          for (const [x, y, s] of [[-0.36, 0.3, 1], [-0.4, 0.55, 0.8], [-0.33, 0.8, 1], [0.35, 0.28, 0.9], [0.41, 0.5, 1], [0.34, 0.78, 0.8]]) {
            crease(canvas, `M${c + Math.sign(x) * 8} ${h * (0.5 + (y - 0.5) * 0.45)}Q${c + w * x * 0.5} ${h * (y + 0.05)} ${c + w * x} ${h * y}`, 1.1 * s);
          }
        },
      );
      band(canvas, ribbon, `M${c - 7} ${top + pinch - 1}Q${c - 4} ${h * 0.55} ${c - 7} ${foot - 2}H${c + 7}Q${c + 4} ${h * 0.55} ${c + 7} ${top + pinch - 1}Z`, [c - 7, 0], [c + 7, 0]);
      bow(canvas, c, top + pinch, size, ribbon);
      return;
    }
    if (shape === 'bottle') {
      const [neck, half] = [h * 0.3, w * 0.13];
      let frill = '';
      for (let i = 0; i < 10; i++) frill += `L${(w * (0.1 + i * 0.08 + 0.04)).toFixed(1)} ${(3 + ((i * 7) % 5) + 4).toFixed(1)}L${(w * (0.1 + (i + 1) * 0.08)).toFixed(1)} ${(((i * 5) % 6)).toFixed(1)}`;
      fill(
        `M${w * 0.1} 4${frill}C${w * 0.86} ${neck * 0.5} ${c + half + 4} ${neck * 0.7} ${c + half} ${neck}` +
        `C${c + half + 1} ${h * 0.42} ${w * 0.97} ${h * 0.44} ${w * 0.98} ${h * 0.58}V${h - 4}Q${w * 0.96} ${h} ${w * 0.9} ${h}H${w * 0.1}Q${w * 0.04} ${h} ${w * 0.02} ${h - 4}V${h * 0.58}` +
        `C${w * 0.03} ${h * 0.44} ${c - half - 1} ${h * 0.42} ${c - half} ${neck}C${c - half - 4} ${neck * 0.7} ${w * 0.14} ${neck * 0.5} ${w * 0.1} 4Z`,
        () => {
          for (const x of [-0.34, -0.17, 0.02, 0.19, 0.36]) {
            crease(canvas, `M${c + w * x * 0.3} ${neck}Q${c + w * x * 0.7} ${neck * 0.6} ${c + w * x} 4`, 1.2);
            crease(canvas, `M${c + w * x * 0.3} ${neck}Q${c + w * x * 0.6} ${h * 0.44} ${c + w * x * 1.2} ${h * 0.62}`, 0.9);
          }
        },
      );
      band(canvas, ribbon, `M${c - half - 2} ${neck - 4}Q${c} ${neck - 1} ${c + half + 2} ${neck - 4}V${neck + 4}Q${c} ${neck + 7} ${c - half - 2} ${neck + 4}Z`, [0, neck - 5], [0, neck + 7]);
      bow(canvas, c, neck + 1, size, ribbon);
      return;
    }
    if (shape === 'envelope') {
      const top = h * 0.06;
      fill(`M1.500 ${top}L${w - 1} ${top + 1}L${w} ${h - 1}L0 ${h}Z`, () => {
        const flap = pathOf(`M0 ${top}L${c - 8} ${h * 0.58}Q${c} ${h * 0.65} ${c + 8} ${h * 0.58}L${w} ${top}Z`);
        cast(canvas, flap, 0.5, 2.4, 2.4, 0.5);
        clipped(canvas, flap, () => {
          layPaper(canvas, w, h, paper, { scale: Math.max(1.05, w / 130), from: 9 });
          canvas.drawPath(flap, gradient([0, 0], [w * 0.4, h * 0.7], ['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.1)']));
        });
        canvas.drawPath(flap, paintOf(deep, 0.8, 0.9));
        crease(canvas, `M0 ${h}L${w * 0.36} ${h * 0.56}M${w} ${h}L${w * 0.64} ${h * 0.56}`, 0.9);
      });
      band(canvas, ribbon, `M0.500 ${h * 0.3}L${w - 0.5} ${h * 0.29}V${h * 0.29 + 10}L0.500 ${h * 0.3 + 10}Z`, [0, h * 0.3], [0, h * 0.3 + 10]);
      bow(canvas, c, h * 0.3 + 4, size * 0.86, ribbon);
      return;
    }
    // A box: a lid's fold along the top, ribbon both ways, the bow sitting on it.
    fill(packed(w, h, w + h, 0.6, 1.8), () => {
      crease(canvas, `M0 ${h * 0.075}Q${c} ${h * 0.065} ${w} ${h * 0.08}`, 1);
      crease(canvas, `M${w * 0.86} ${h * 0.08}Q${w * 0.87} ${h * 0.5} ${w * 0.855} ${h}`, 0.8);
      canvas.drawPath(pathOf(`M0 ${h}V${h - 9}H${w}V${h}Z`), gradient([0, h - 9], [0, h], ['rgba(0,0,0,0)', 'rgba(0,0,0,0.34)']));
    });
    const [y, wide] = [h * (shape === 'tall' ? 0.3 : 0.42), Math.max(11, w * 0.095)];
    band(canvas, ribbon, `M-0.500 ${y}H${w + 0.5}V${y + wide}H-0.500Z`, [0, y], [0, y + wide]);
    band(canvas, ribbon, `M${c - wide / 2} -0.500H${c + wide / 2}V${h + 0.3}H${c - wide / 2}Z`, [c - wide / 2, 0], [c + wide / 2, 0]);
    canvas.drawPath(pathOf(`M${c - wide / 2} ${y - 1}H${c + wide / 2}M${c - wide / 2} ${y + wide + 1}H${c + wide / 2}`), blurred(paintOf(ribbon[2], 0.8, 1), 0.8));
    bow(canvas, c, 3, size, ribbon);
  }, { pad: GIFT_PAD, stand: { colour: ground, radius: 3 } });
}

/** The top of a wrapped one, held up: paper, ribbon both ways and the bow. A label goes over the rest. */
export function wrappedLidSheet(paper: number, w: number, h: number, covered: SkPath): Sheet {
  const { ground, deep, ribbon } = paperAt(paper);
  return drawSheet(`wrapped-lid-${paper}-${w}-${h}`, w, h, (canvas) => uncovered(canvas, covered, () => {
    const shape = pathOf(packed(w, h, 43, 1, 4));
    clipped(canvas, shape, () => {
      layPaper(canvas, w, h, paper, { scale: 2.1, from: 6 });
      sheen(canvas, w, h, deep);
      crease(canvas, `M0 ${h * 0.2}C${w * 0.3} ${h * 0.19} ${w * 0.7} ${h * 0.215} ${w} ${h * 0.2}`, 0.8);
      crease(canvas, `M${w * 0.8} 0C${w * 0.79} ${h * 0.4} ${w * 0.81} ${h * 0.7} ${w * 0.8} ${h}`, 0.7);
      canvas.save();
      canvas.translate(1.2, 1.3);
      canvas.drawPath(shape, paintOf('#FFFFFF', 0.5, 2));
      canvas.restore();
    });
    const [c, y] = [w / 2, 46];
    band(canvas, ribbon, `M0 ${y - 12}H${w}V${y + 12}H0Z`, [0, y - 12], [0, y + 12]);
    band(canvas, ribbon, `M${c - 12} 0H${c + 12}V${h}H${c - 12}Z`, [c - 12, 0], [c + 12, 0]);
    bow(canvas, c, y, 150, ribbon);
  }), { pad: 9, rank: 0, stand: { colour: ground, radius: 4 } });
}
