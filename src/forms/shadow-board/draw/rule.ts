import { BlendMode, ClipOp, Skia } from '@shopify/react-native-skia';

import { blurred, drawSheet, glow, gradient, noise, paintOf, pathOf, type Sheet } from './sheet';

/** How far each leaf runs in under the brass of the hinge. */
export const LAP = 7;

/** A leaf of the rule: square where it meets the hinge, rounded and capped in brass at its far end. */
const leafShape = (w: number, h: number, r = h * 0.3) =>
  `M${r} 0H${w}V${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;

/**
 * One leaf of a carpenter's folding rule, in boxwood. The one lying open is
 * pale and clean; the one folded back is browner, as the outside of a rule goes.
 * Both are drawn with the capped end to the left: the right-hand one is turned.
 */
export function leafSheet(width: number, height: number, side: 'left' | 'right', up: boolean): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`leaf-${side}-${w}-${h}-${up}`, w, h, (canvas) => {
    canvas.save();
    if (side === 'right') {
      canvas.translate(w, 0);
      canvas.scale(-1, 1);
    }
    const shape = pathOf(leafShape(w, h));
    canvas.save();
    canvas.translate(up ? 0.5 : 0, up ? 4 : 2);
    canvas.drawPath(shape, blurred(paintOf('#1E0F02', up ? 0.6 : 0.5), up ? 3.2 : 1.6));
    canvas.restore();
    canvas.drawPath(shape, gradient({ x: 0, y: 0 }, { x: 0, y: h }, up ? ['#FBE7AF', '#F3D68F', '#E2BC6C'] : ['#DCB36C', '#CD9E56', '#B08340'], [0, 0.45, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    // Boxwood is close-grained: fine lines along it, and a slow cloud of handling.
    noise(canvas, w, h, 0.012, 0.42, up ? 0.3 : 0.42, { octaves: 3, seed: up ? 14 : 22, contrast: 2.4 });
    noise(canvas, w, h, 0.02, 0.05, up ? 0.16 : 0.3, { seed: 5, contrast: 2 });
    // Eighths along the top edge, a longer line at each half, the longest at the inch.
    const inch = Math.max(30, Math.min(44, w / 5));
    const cap = h * 0.36;
    for (let i = 1, x = w - LAP - 6; x > cap + 3; i++, x = w - LAP - 6 - (i * inch) / 8) {
      const long = i % 8 === 0 ? 0.25 : i % 4 === 0 ? 0.19 : 0.12;
      canvas.drawLine(x, 0, x, h * long, paintOf('#3A2408', i % 8 === 0 ? 0.85 : 0.6, i % 8 === 0 ? 1.1 : 0.8));
    }
    // The brass cap, pinned twice, with the wood let into it.
    const brass = pathOf(`M0 0H${cap}Q${cap * 0.72} ${h / 2} ${cap} ${h}H0Z`);
    canvas.drawPath(brass, gradient({ x: 0, y: 0 }, { x: cap, y: h }, up ? ['#FFF3BE', '#DDB54E', '#8F6B1D'] : ['#D9BB6C', '#A98336', '#6B4F16'], [0, 0.45, 1]));
    canvas.drawPath(pathOf(`M${cap} 0Q${cap * 0.72} ${h / 2} ${cap} ${h}`), paintOf('#4E390C', 0.75, 0.9));
    for (const y of [h * 0.27, h * 0.73]) {
      canvas.drawCircle(cap * 0.46, y, 1.7, paintOf('#5C430E', 0.8));
      canvas.drawCircle(cap * 0.42, y - 0.5, 0.9, paintOf('#FFF6D2', 0.8));
    }
    canvas.drawRect(Skia.XYWHRect(0, 0, w, 1.1), paintOf('#FFFFFF', up ? 0.7 : 0.35));
    canvas.drawRect(Skia.XYWHRect(0, h - 1.6, w, 1.6), paintOf('#4A2C0A', 0.4));
    canvas.restore();
    canvas.drawPath(shape, paintOf('#4A2C0A', 0.6, 0.9));
    canvas.restore();
  }, { stand: { colour: up ? '#F3D68F' : '#CD9E56', radius: h * 0.3 }, pad: 9, density: 3, rank: 0 });
}

/** The knuckle the two leaves turn on. */
export function hingeSheet(size: number): Sheet {
  const w = Math.round(size);
  const r = w / 2;
  return drawSheet(`hinge-${w}`, w, w, (canvas) => {
    canvas.drawCircle(r + 0.5, r + 3, r, blurred(paintOf('#1E0F02', 0.6), 2.4));
    canvas.drawCircle(r, r, r, glow({ x: r * 0.6, y: r * 0.5 }, r * 1.9, ['#FFF3BE', '#DDB54E', '#8F6B1D'], [0, 0.5, 1]));
    canvas.save();
    canvas.clipPath(pathOf(`M0 ${r}a${r} ${r} 0 1 0 ${w} 0a${r} ${r} 0 1 0 ${-w} 0z`), ClipOp.Intersect, true);
    noise(canvas, w, w, 0.03, 0.5, 0.4, { seed: 8, contrast: 2.2 });
    canvas.restore();
    // The joint: two plates turned about one pin.
    canvas.drawPath(pathOf(`M${r} 0.8Q${r * 0.62} ${r} ${r} ${w - 0.8}`), paintOf('#4E390C', 0.8, 1));
    canvas.drawPath(pathOf(`M${r + 1.1} 0.8Q${r * 0.62 + 1.1} ${r} ${r + 1.1} ${w - 0.8}`), paintOf('#FFF6D2', 0.55, 0.8));
    canvas.drawCircle(r, r, r - 0.5, paintOf('#54390A', 0.75, 0.9));
    for (const [x, y, size] of [[r, r, 3.6], [r * 0.38, r, 1.7], [r * 1.62, r, 1.7]] as const) {
      canvas.drawCircle(x + 0.3, y + 0.7, size + 0.4, paintOf('#3A2706', 0.7));
      canvas.drawCircle(x, y, size, glow({ x: x - size * 0.4, y: y - size * 0.5 }, size * 1.8, ['#FFFBE6', '#E3BF5C', '#7A5A18'], [0, 0.5, 1]));
    }
  }, { stand: { colour: '#DDB54E', radius: r }, pad: 7, density: 3, rank: 0 });
}

/** A stroke of red wax crayon, there and back, under the word that counts. */
export function crayonSheet(width: number): Sheet {
  const w = Math.round(width / 4) * 4;
  return drawSheet(`crayon-${w}`, w, 6, (canvas) => {
    canvas.saveLayer();
    canvas.drawPath(pathOf(`M1 3.4Q${w * 0.3} 1.2 ${w * 0.62} 2.2T${w - 2} 1.6Q${w * 0.7} 3.4 ${w * 0.42} 4.6`), paintOf('#B3261C', 0.95, 2.3));
    // Wax skips over the grain.
    const skip = paintOf('#000000', 0.4, 0.6);
    skip.setBlendMode(BlendMode.DstOut);
    for (let x = 6; x < w; x += 9) canvas.drawLine(x, 0.6, x + 3.4, 1.4, skip);
    canvas.restore();
  }, { pad: 3, density: 3 });
}
