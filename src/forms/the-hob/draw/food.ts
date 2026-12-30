import { BlendMode, type SkCanvas } from '@shopify/react-native-skia';

import type { Bit, Food } from '../look';
import { at, ball, blob, circle, grain, ink, inside, pathOf, scatter, soft, under, wash, type Random } from './kit';

/** Darker and lighter by hand: what the shaded and lit side of a thing are. */
function mix(hex: string, to: string, share: number): string {
  const part = (one: string, i: number) => parseInt(one.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(hex, i) * (1 - share) + part(to, i) * share).toString(16).padStart(2, '0')).join('')}`;
}
const lit = (hex: string, share = 0.4) => mix(hex, '#FFF6DC', share);
const shade = (hex: string, share = 0.4) => mix(hex, '#200C04', share);

/** One thing in the food, about its own middle, `s` from middle to edge. */
function drawBit(canvas: SkCanvas, { k, c }: Bit, s: number, random: Random) {
  const shadow = (path: ReturnType<typeof circle>) => {
    canvas.save();
    canvas.translate(s * 0.1, s * 0.16);
    canvas.drawPath(path, under('#200A02', 0.5, Math.max(0.3, s * 0.12)));
    canvas.restore();
  };
  switch (k) {
    case 'egg': {
      const white = blob(0, 0, s, random, 0.17, 8);
      shadow(white);
      canvas.drawPath(white, ball(0, 0, s, ['#FFFFFF', '#FBF7EA', '#DDCDB2'], [0, 0.6, 1]));
      canvas.drawPath(white, ink('#E6B98A', 0.6, s * 0.05));
      const [x, y] = [(random() - 0.5) * s * 0.3, (random() - 0.5) * s * 0.3];
      canvas.drawCircle(x + s * 0.03, y + s * 0.07, s * 0.42, soft('#B4781A', 0.55, s * 0.07));
      canvas.drawCircle(x, y, s * 0.39, ball(x, y, s * 0.39, ['#FFDC6B', '#F7AE24', '#D47C0C'], [0, 0.55, 1]));
      canvas.drawOval({ x: x - s * 0.22, y: y - s * 0.24, width: s * 0.17, height: s * 0.1 }, ink('#FFFFFF', 0.85));
      return;
    }
    case 'leaf': {
      const leaf = pathOf(`M0 ${-s}Q${s * 0.85} ${-s * 0.3} ${s * 0.25} ${s * 0.75}Q0 ${s} ${-s * 0.25} ${s * 0.75}Q${-s * 0.85} ${-s * 0.3} 0 ${-s}Z`);
      shadow(leaf);
      canvas.drawPath(leaf, wash(-s, -s, s, s, [lit(c, 0.3), c, shade(c, 0.35)]));
      if (s > 1.6) canvas.drawLine(0, -s * 0.7, 0, s * 0.95, ink(lit(c, 0.45), 0.8, Math.max(0.25, s * 0.09)));
      return;
    }
    case 'fleck':
      canvas.drawPath(blob(0, 0, s, random, 0.4, 5), ink(c, 0.9));
      return;
    case 'crumb': {
      const crumb = blob(0, 0, s, random, 0.3, 6);
      shadow(crumb);
      canvas.drawPath(crumb, ball(0, 0, s, [lit(c, 0.5), c, shade(c, 0.25)], [0, 0.55, 1]));
      return;
    }
    case 'chunk': {
      const chunk = blob(0, 0, s, random, 0.26, 6);
      shadow(chunk);
      canvas.drawPath(chunk, ball(0, 0, s * 1.1, [lit(c, 0.45), c, shade(c, 0.42)], [0, 0.5, 1]));
      canvas.drawOval({ x: -s * 0.5, y: -s * 0.56, width: s * 0.45, height: s * 0.2 }, ink('#FFFFFF', 0.4));
      return;
    }
    case 'pea': {
      const pea = blob(0, 0, s, random, 0.07, 7);
      shadow(pea);
      canvas.drawPath(pea, ball(0, 0, s, [lit(c, 0.55), c, shade(c, 0.45)], [0, 0.5, 1]));
      return;
    }
    case 'ring': {
      const ring = blob(0, 0, s * 0.72, random, 0.12, 8);
      canvas.save();
      canvas.translate(s * 0.08, s * 0.14);
      canvas.drawPath(ring, under('#3A1A04', 0.5, s * 0.1, s * 0.46));
      canvas.restore();
      canvas.drawPath(ring, ink(shade(c, 0.3), 1, s * 0.5));
      canvas.drawPath(ring, ink(c, 1, s * 0.4));
      canvas.save();
      canvas.translate(-s * 0.05, -s * 0.06);
      canvas.drawPath(ring, ink(lit(c, 0.55), 0.75, s * 0.14));
      canvas.restore();
      return;
    }
    case 'mushroom': {
      // Cut from top to bottom: a cap, a stalk, and the gills in between.
      const cut = pathOf(`M${-s} ${s * 0.1}Q${-s * 0.95} ${-s * 0.8} 0 ${-s * 0.82}Q${s * 0.95} ${-s * 0.8} ${s} ${s * 0.1}Q${s * 0.6} ${s * 0.3} ${s * 0.27} ${s * 0.12}L${s * 0.3} ${s * 0.86}Q0 ${s * 1.02} ${-s * 0.3} ${s * 0.86}L${-s * 0.27} ${s * 0.12}Q${-s * 0.6} ${s * 0.3} ${-s} ${s * 0.1}Z`);
      shadow(cut);
      canvas.drawPath(cut, wash(-s, -s, s, s, [lit(c, 0.6), lit(c, 0.3), c]));
      canvas.drawPath(cut, ink(shade(c, 0.45), 0.9, s * 0.11));
      canvas.drawPath(pathOf(`M${-s * 0.62} ${-s * 0.02}Q0 ${-s * 0.3} ${s * 0.62} ${-s * 0.02}`), ink(shade(c, 0.6), 0.7, s * 0.13));
      return;
    }
    case 'slice': {
      const round = circle(0, 0, s);
      shadow(round);
      canvas.drawPath(round, ink(shade(c, 0.12)));
      canvas.drawCircle(0, 0, s * 0.86, ink('#FFFBE4'));
      for (let i = 0; i < 9; i++) {
        const [a, b] = [i * 40 + 4, i * 40 + 36];
        const [[x0, y0], [x1, y1]] = [at(a, s * 0.76), at(b, s * 0.76)];
        canvas.drawPath(pathOf(`M0 0L${x0} ${y0}Q${(x0 + x1) * 0.56} ${(y0 + y1) * 0.56} ${x1} ${y1}Z`), ink(c, 0.92));
      }
      return;
    }
    case 'wedge': {
      const wedge = pathOf(`M${-s} 0Q0 ${-s * 1.15} ${s} 0Q0 ${s * 0.34} ${-s} 0Z`);
      shadow(wedge);
      canvas.drawPath(wedge, ink(shade(c, 0.25)));
      canvas.drawPath(pathOf(`M${-s * 0.8} ${-s * 0.04}Q0 ${-s * 0.86} ${s * 0.8} ${-s * 0.04}Q0 ${s * 0.18} ${-s * 0.8} ${-s * 0.04}Z`), wash(0, -s, 0, s * 0.3, [lit(c, 0.65), lit(c, 0.3)]));
      canvas.drawPath(pathOf(`M0 ${s * 0.05}V${-s * 0.42}M${-s * 0.1} ${s * 0.05}L${-s * 0.42} ${-s * 0.26}M${s * 0.1} ${s * 0.05}L${s * 0.42} ${-s * 0.26}`), ink('#FFFFFF', 0.7, s * 0.06));
      return;
    }
    case 'toast': {
      const slice = pathOf(`M${-s} ${s * 0.1}Q${-s * 1.02} ${-s * 0.62} 0 ${-s * 0.64}Q${s * 1.02} ${-s * 0.62} ${s} ${s * 0.1}Q${s * 0.95} ${s * 0.62} 0 ${s * 0.62}Q${-s * 0.95} ${s * 0.62} ${-s} ${s * 0.1}Z`);
      shadow(slice);
      canvas.drawPath(slice, ink('#8A5220'));
      canvas.save();
      canvas.scale(0.9, 0.86);
      canvas.drawPath(slice, wash(-s, -s, s, s, ['#F3D48F', c, '#B27A34']));
      // Cheese, gone at the edges.
      for (let i = 0; i < 9; i++) {
        const [x, y] = [(random() - 0.5) * s * 1.4, (random() - 0.5) * s * 0.8];
        canvas.drawPath(blob(x, y, s * (0.1 + random() * 0.12), random, 0.3, 6), ink(random() > 0.45 ? '#FBE7A8' : '#A6601C', 0.75));
      }
      canvas.restore();
      return;
    }
    case 'half': {
      // Half of something round, cut side up: an apple, an aubergine, a tomato.
      const round = blob(0, 0, s, random, 0.07, 9);
      shadow(round);
      canvas.drawPath(round, ink(shade(c, 0.4)));
      canvas.drawCircle(-s * 0.02, -s * 0.04, s * 0.88, ball(0, 0, s, [lit(c, 0.55), c, shade(c, 0.22)], [0, 0.62, 1]));
      canvas.drawPath(pathOf(`M${-s * 0.5} ${s * 0.1}Q0 ${-s * 0.32} ${s * 0.5} ${s * 0.1}`), ink(shade(c, 0.35), 0.5, s * 0.08));
      canvas.drawPath(pathOf(`M${-s * 0.62} ${-s * 0.28}Q${-s * 0.3} ${-s * 0.68} ${s * 0.16} ${-s * 0.66}`), ink('#FFFFFF', 0.45, s * 0.1));
      return;
    }
    case 'stick': {
      const stick = pathOf(`M${-s} ${s * 0.12}Q0 ${-s * 0.3} ${s} ${-s * 0.04}`);
      canvas.save();
      canvas.translate(s * 0.06, s * 0.14);
      canvas.drawPath(stick, under('#200A02', 0.5, s * 0.08, s * 0.24));
      canvas.restore();
      canvas.drawPath(stick, ink(shade(c, 0.3), 1, s * 0.25));
      canvas.drawPath(stick, ink(c, 1, s * 0.18));
      canvas.drawPath(stick, ink(lit(c, 0.6), 0.6, s * 0.05));
      return;
    }
    case 'pool': {
      const pool = blob(0, 0, s, random, 0.24, 8);
      canvas.drawPath(pool, ink(shade(c, 0.3), 0.9));
      canvas.save();
      canvas.scale(0.9, 0.9);
      canvas.drawPath(pool, ball(0, 0, s, [lit(c, 0.4), c, shade(c, 0.2)], [0, 0.4, 1]));
      canvas.restore();
      canvas.drawOval({ x: -s * 0.5, y: -s * 0.5, width: s * 0.5, height: s * 0.2 }, ink('#FFFFFF', 0.5));
      return;
    }
    default:
  }
}

/** Marks that are of the whole pan rather than put here and there in it. */
function drawWhole(canvas: SkCanvas, { k, c, n, s: share }: Bit, r: number, random: Random): boolean {
  const s = r * share;
  switch (k) {
    case 'swirl':
      for (let i = 0; i < n; i++) {
        canvas.save();
        canvas.translate((random() - 0.5) * r * 0.5, (random() - 0.5) * r * 0.5);
        canvas.rotate(random() * 360, 0, 0);
        const line = pathOf(`M${-s} 0C${-s * 0.6} ${-s * 0.9} ${s * 0.7} ${-s * 0.8} ${s * 0.62} ${s * 0.05}S${-s * 0.42} ${s * 0.62} ${-s * 0.36} ${s * 0.02}S${s * 0.2} ${-s * 0.3} ${s * 0.16} ${s * 0.08}`);
        canvas.drawPath(line, ink(c, 0.35, r * 0.09));
        canvas.drawPath(line, ink(c, 0.9, r * 0.045));
        canvas.restore();
      }
      return true;
    case 'drizzle': {
      const line = pathOf(`M${-s} ${-s * 0.2}Q${-s * 0.6} ${-s * 0.9} ${-s * 0.3} ${-s * 0.1}T${s * 0.3} ${-s * 0.2}T${s * 0.85} ${s * 0.1}Q${s * 0.5} ${s * 0.8} ${s * 0.1} ${s * 0.4}T${-s * 0.7} ${s * 0.45}`);
      canvas.drawPath(line, ink(shade(c, 0.35), 0.5, r * 0.11));
      canvas.drawPath(line, ink(c, 0.92, r * 0.075));
      canvas.drawPath(line, ink('#FFFFFF', 0.45, r * 0.018));
      return true;
    }
    case 'ridge':
      // Pasta in its folds, or mash after the fork.
      for (let i = 0; i < n; i++) {
        const y = ((i + 0.5) / n - 0.5) * 2 * s;
        const half = Math.sqrt(Math.max(0, r * r * 0.9 - y * y));
        const lift = () => (random() - 0.5) * r * 0.2;
        const line = pathOf(`M${-half} ${y + lift()}C${-half * 0.4} ${y + lift()} ${half * 0.3} ${y + lift()} ${half} ${y + lift()}`);
        canvas.save();
        canvas.translate(0, r * 0.035);
        canvas.drawPath(line, ink('#6B3D0C', 0.5, r * 0.1));
        canvas.restore();
        canvas.drawPath(line, ink(c, 1, r * 0.085));
        canvas.drawPath(line, ink('#FFF9E2', 0.5, r * 0.025));
      }
      return true;
    case 'fillet':
      for (let i = 0; i < n; i++) {
        canvas.save();
        canvas.rotate(-14, 0, 0);
        canvas.translate(0, (i - (n - 1) / 2) * s * 0.92);
        const w = s * 1.2;
        const h = s * 0.36;
        const fish = pathOf(`M${-w} ${-h * 0.5}Q${-w * 0.2} ${-h * 1.3} ${w} ${-h * 0.75}Q${w * 1.08} 0 ${w * 0.95} ${h * 0.75}Q${-w * 0.2} ${h * 1.2} ${-w} ${h * 0.45}Q${-w * 1.08} 0 ${-w} ${-h * 0.5}Z`);
        canvas.save();
        canvas.translate(r * 0.02, r * 0.045);
        canvas.drawPath(fish, soft('#000000', 0.6, r * 0.03));
        canvas.restore();
        canvas.drawPath(fish, wash(0, -h, 0, h, [lit(c, 0.35), c, shade(c, 0.35)]));
        inside(canvas, fish, () => {
          for (let x = -w; x < w * 1.2; x += w * 0.24) canvas.drawPath(pathOf(`M${x} ${-h * 1.2}Q${x + w * 0.2} 0 ${x} ${h * 1.2}`), ink('#FFE3CC', 0.65, r * 0.018));
          canvas.drawPath(pathOf(`M${-w} ${h * 0.7}Q0 ${h * 1.3} ${w} ${h * 0.7}`), ink('#5A1F08', 0.65, r * 0.06));
        });
        canvas.restore();
      }
      return true;
    case 'shell':
      // Aubergine halves, scored and glazed.
      for (let i = 0; i < n; i++) {
        canvas.save();
        canvas.translate((i - (n - 1) / 2) * s * 0.88, (i % 2 ? 1 : -1) * r * 0.05);
        canvas.rotate((random() - 0.5) * 16 + (i % 2 ? 180 : 0), 0, 0);
        const half = pathOf(`M0 ${-s * 1.12}Q${s * 0.28} ${-s * 0.98} ${s * 0.3} ${-s * 0.3}Q${s * 0.62} ${s * 0.95} 0 ${s * 1.08}Q${-s * 0.62} ${s * 0.95} ${-s * 0.3} ${-s * 0.3}Q${-s * 0.28} ${-s * 0.98} 0 ${-s * 1.12}Z`);
        canvas.save();
        canvas.translate(r * 0.02, r * 0.05);
        canvas.drawPath(half, soft('#000000', 0.6, r * 0.03));
        canvas.restore();
        canvas.drawPath(half, ink(c));
        canvas.scale(0.84, 0.9);
        canvas.drawPath(half, ball(0, 0, s, ['#F2BC5E', '#CE7F26', '#8A4310'], [0, 0.6, 1]));
        inside(canvas, half, () => {
          for (let d = -s * 2; d < s * 2; d += s * 0.27) {
            canvas.drawLine(-s, d, s, d + s * 1.3, ink('#6B2C08', 0.6, r * 0.018));
            canvas.drawLine(-s, d + s * 1.3, s, d, ink('#6B2C08', 0.6, r * 0.018));
          }
        });
        canvas.restore();
      }
      return true;
    case 'bird': {
      canvas.save();
      canvas.rotate(-18, 0, 0);
      const body = pathOf(`M0 ${-s * 1.02}Q${s * 0.52} ${-s} ${s * 0.6} ${-s * 0.3}Q${s * 0.98} ${s * 0.1} ${s * 0.66} ${s * 0.62}Q${s * 0.56} ${s * 0.98} ${s * 0.22} ${s * 0.86}Q0 ${s} ${-s * 0.22} ${s * 0.86}Q${-s * 0.56} ${s * 0.98} ${-s * 0.66} ${s * 0.62}Q${-s * 0.98} ${s * 0.1} ${-s * 0.6} ${-s * 0.3}Q${-s * 0.52} ${-s} 0 ${-s * 1.02}Z`);
      canvas.save();
      canvas.translate(r * 0.03, r * 0.06);
      canvas.drawPath(body, soft('#000000', 0.6, r * 0.05));
      canvas.restore();
      canvas.drawPath(body, ball(0, -s * 0.1, s * 1.1, ['#F3C878', c, '#8A4E16'], [0, 0.55, 1]));
      // The breast bone, the legs, and the string round them.
      canvas.drawPath(pathOf(`M0 ${-s * 0.8}V${s * 0.35}`), ink('#8A4E16', 0.5, s * 0.05));
      for (const side of [-1, 1]) {
        const leg = pathOf(`M${side * s * 0.62} ${-s * 0.02}Q${side * s * 0.78} ${s * 0.5} ${side * s * 0.12} ${s * 0.9}Q${side * s * 0.02} ${s * 0.6} ${side * s * 0.2} ${s * 0.32}Q${side * s * 0.3} ${s * 0.02} ${side * s * 0.62} ${-s * 0.02}Z`);
        canvas.drawPath(leg, ball(side * s * 0.4, s * 0.3, s * 0.6, ['#F6D08A', '#CC8A3A', '#94581C'], [0, 0.55, 1]));
        canvas.drawPath(leg, ink('#7A430F', 0.55, s * 0.035));
      }
      canvas.drawPath(pathOf(`M${-s * 0.24} ${s * 0.72}Q0 ${s * 0.84} ${s * 0.24} ${s * 0.72}`), ink('#F7EFDC', 0.95, s * 0.05));
      canvas.drawOval({ x: -s * 0.36, y: -s * 0.72, width: s * 0.26, height: s * 0.44 }, soft('#FFFFFF', 0.5, s * 0.05));
      canvas.restore();
      return true;
    }
    default:
      return false;
  }
}

/** A round of food, `r` across the half. */
export function drawFood(canvas: SkCanvas, x: number, y: number, r: number, food: Food, random: Random) {
  canvas.save();
  canvas.translate(x, y);
  inside(canvas, circle(0, 0, r), () => {
    canvas.drawCircle(0, 0, r, ball(0, 0, r, food.base, [0, 0.55, 1], 0.2));
    grain(canvas, 'cloud', -r, -r, r * 2, r * 2, 0.55, { seed: Math.floor(random() * 90) });
    grain(canvas, 'fine', -r, -r, r * 2, r * 2, 0.4, { seed: Math.floor(random() * 90), mode: BlendMode.Overlay });
    for (const bit of food.bits) {
      if (drawWhole(canvas, bit, r, random)) continue;
      const spread = Math.max(0.2, 0.94 - bit.s * 0.95);
      // Eggs and slices keep apart; the small things fall where they fall.
      for (const [dx, dy] of scatter(bit.n, r * spread, random)) {
        canvas.save();
        canvas.translate(dx, dy);
        canvas.rotate(bit.k === 'egg' ? random() * 60 : random() * 360, 0, 0);
        drawBit(canvas, bit, r * bit.s * (0.82 + random() * 0.36), random);
        canvas.restore();
      }
    }
    if (food.wet) {
      canvas.drawPath(pathOf(`M${-r * 0.8} ${-r * 0.1}Q${-r * 0.66} ${-r * 0.68} ${-r * 0.05} ${-r * 0.82}`), soft('#FFFFFF', 0.42, r * 0.035, r * 0.055));
      canvas.drawPath(pathOf(`M${r * 0.3} ${r * 0.78}Q${r * 0.66} ${r * 0.6} ${r * 0.8} ${r * 0.2}`), soft('#FFFFFF', 0.16, r * 0.03, r * 0.04));
    }
  });
  canvas.restore();
}
