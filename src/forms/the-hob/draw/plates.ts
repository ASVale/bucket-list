import type { SkCanvas } from '@shopify/react-native-skia';

import type { Food, Glaze } from '../look';
import { seededFrom } from '../seed';
import { drawFood } from './food';
import { at, ball, blob, circle, drawSheet, ink, inside, pathOf, soft, wash, type Random, type Sheet } from './kit';

/** A plate, looked straight down on (or straight at, in the rack). */
function drawPlate(canvas: SkCanvas, r: number, glaze: Glaze | null, gold: boolean, random: Random) {
  const edge = blob(0, 0, r, random, 0.006, 24);
  canvas.save();
  canvas.translate(r * 0.05, r * 0.11);
  canvas.drawPath(edge, soft('#1E1208', 0.5, Math.max(1, r * 0.055)));
  canvas.restore();
  canvas.drawPath(edge, wash(-r, -r, r, r, ['#FFFFFF', '#E6E0D0', '#AFA68F']));
  canvas.drawCircle(0, 0, r * 0.975, ball(0, 0, r, ['#FFFFFF', '#FBF9F1', '#E9E4D6'], [0, 0.6, 1]));
  if (glaze) drawRim(canvas, r, glaze, random);
  if (gold) {
    canvas.drawCircle(0, 0, r * 0.955, wash(-r, -r, r, r, ['#FFF0B4', '#D9A636', '#8C6414', '#F0CB66', '#A87A1E'], undefined, r * 0.055));
  }
  // The step down to the well: dark on the near side of the light, bright across from it.
  canvas.drawCircle(0, 0, r * 0.665, wash(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6, ['rgba(90,74,44,0.42)', 'rgba(255,255,255,0)', 'rgba(255,255,255,1)'], undefined, r * 0.035));
  canvas.drawCircle(0, 0, r * 0.645, ball(0, 0, r * 0.65, ['#F4F0E5', '#FCFAF4', '#FFFFFF'], [0, 0.6, 1], 0.5));
  canvas.drawPath(pathOf(`M${-r * 0.82} ${-r * 0.2}Q${-r * 0.68} ${-r * 0.66} ${-r * 0.22} ${-r * 0.81}`), soft('#FFFFFF', 0.95, r * 0.018, r * 0.045));
}

function drawRim(canvas: SkCanvas, r: number, { rim, colour }: Glaze, random: Random) {
  const round = (n: number, draw: (i: number) => void) => {
    for (let i = 0; i < n; i++) {
      canvas.save();
      canvas.rotate((i * 360) / n + (random() - 0.5) * 1.8, 0, 0);
      draw(i);
      canvas.restore();
    }
  };
  switch (rim) {
    case 'feather':
      // Combed in from the edge with a brush while the glaze was wet.
      canvas.drawCircle(0, 0, r * 0.95, ink(colour, 0.92, r * 0.055));
      round(64, () => canvas.drawLine(r * 0.94, 0, r * (0.8 + random() * 0.07), r * 0.012, ink(colour, 0.5 + random() * 0.35, r * 0.026)));
      return;
    case 'line':
      canvas.drawCircle(0, 0, r * 0.93, ink(colour, 0.95, r * 0.05));
      canvas.drawCircle(0, 0, r * 0.85, ink(colour, 0.85, r * 0.016));
      return;
    case 'dots':
      canvas.drawCircle(0, 0, r * 0.955, ink(colour, 0.9, r * 0.022));
      round(26, () => canvas.drawCircle(r * 0.835, 0, r * (0.03 + random() * 0.008), ink(colour, 0.92)));
      return;
    case 'leaves':
      canvas.drawCircle(0, 0, r * 0.82, ink(colour, 0.75, r * 0.014));
      round(24, (i) => canvas.drawPath(pathOf(`M${r * 0.82} 0Q${r * (i % 2 ? 0.93 : 0.86)} ${-r * 0.01} ${r * (i % 2 ? 0.93 : 0.73)} ${r * 0.085}Q${r * 0.82} ${r * 0.09} ${r * 0.82} 0Z`), ink(colour, 0.85)));
      return;
    case 'dashes':
      canvas.drawCircle(0, 0, r * 0.95, ink(colour, 0.9, r * 0.03));
      round(30, () => canvas.drawLine(r * 0.76, 0, r * 0.87, 0, ink(colour, 0.85, r * 0.038)));
      return;
    case 'checks':
      canvas.drawCircle(0, 0, r * 0.955, ink(colour, 0.9, r * 0.02));
      round(28, (i) => {
        const [x, y] = [r * (i % 2 ? 0.75 : 0.835), -r * 0.085];
        canvas.drawPath(pathOf(`M${x} ${y}h${r * 0.085}v${r * 0.17}h${-r * 0.085}Z`), ink(colour, 0.85));
      });
      return;
    default:
  }
}

/** Clean and waiting, at the end of a row: put it on and the dish is done. */
export const emptyPlate = (size: number): Sheet =>
  drawSheet(`plate-empty-${size}`, size, size, (canvas) => {
    canvas.save();
    canvas.translate(size / 2, size / 2);
    drawPlate(canvas, size / 2, { rim: 'line', colour: '#234A8C' }, false, seededFrom('clean'));
    canvas.restore();
  }, { pad: Math.ceil(size * 0.2), stand: { colour: '#FBF9F1', radius: size / 2 }, density: 3 });

/** One from the rack, with the dish painted in the middle of it. */
export const servedPlate = (id: string, name: string, food: Food, glaze: Glaze, gold: boolean, size: number): Sheet =>
  drawSheet(`plate-${id}-${name}-${glaze.rim}-${glaze.colour}-${gold}-${size}`, size, size, (canvas) => {
    const r = size / 2;
    canvas.save();
    canvas.translate(r, r);
    drawPlate(canvas, r, glaze, gold, seededFrom(id));
    // A helping, with the odd splash beside it.
    const random = seededFrom(name);
    canvas.drawCircle(r * 0.02, r * 0.05, r * 0.52, soft('#4A2C10', 0.4, r * 0.03));
    const helping = blob(0, 0, r * 0.525, random, 0.055, 13);
    inside(canvas, helping, () => drawFood(canvas, 0, 0, r * 0.6, food, seededFrom(name)));
    for (let i = 0; i < 4; i++) {
      const [x, y] = at(random() * 360, r * (0.57 + random() * 0.05));
      canvas.drawPath(blob(x, y, r * (0.012 + random() * 0.018), random, 0.3, 6), ink(food.base[1], 0.9));
    }
    canvas.restore();
  }, { pad: Math.ceil(size * 0.14), stand: { colour: '#F6F2E7', radius: size / 2 }, density: 3 });

/** The same plate with nothing in the well, for a photograph to be printed on. */
export const bareplate = (id: string, glaze: Glaze, gold: boolean, size: number): Sheet =>
  drawSheet(`plate-bare-${id}-${glaze.rim}-${gold}-${size}`, size, size, (canvas) => {
    canvas.save();
    canvas.translate(size / 2, size / 2);
    drawPlate(canvas, size / 2, glaze, gold, seededFrom(id));
    canvas.drawPath(circle(0, 0, size * 0.27), ink('#E9E4D6'));
    canvas.restore();
  }, { pad: Math.ceil(size * 0.14), stand: { colour: '#F6F2E7', radius: size / 2 }, density: 3 });
