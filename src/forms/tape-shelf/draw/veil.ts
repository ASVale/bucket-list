import { ClipOp } from '@shopify/react-native-skia';

import { seededFrom } from '../seed';
import { box, ink, path, round, texture, wash } from './brush';
import { drawn, type Sheet } from './drawn';

/**
 * What a surface is made of and what has happened to it, drawn once and laid over
 * every label and every sleeve of that size. Which is which does not show: they
 * differ underneath, and there are two of each. Last in the queue: what is written
 * on the labels is wanted before what they are made of.
 */
export const paperVeil = (w: number, h: number, kind: 0 | 1): Sheet =>
  drawn(`veil-paper-${w}-${h}-${kind}`, w, h, (canvas) => {
    canvas.clipRRect(round(0, 0, w, h, 1.5), ClipOp.Intersect, true);
    const all = { x: 0, y: 0, w, h };
    texture(canvas, all, 'fine', '#5B4823', 0.42, 0.5, { seed: 4 + kind });
    texture(canvas, all, 'blotch', '#8A7040', 1.1, 0.56, { seed: 11 + kind * 7 });
    const random = seededFrom(`paper ${kind}${w}`);
    // A fibre or two in the pulp.
    for (let at = 0; at < 7; at++) {
      const [x, y] = [random() * w, random() * h];
      canvas.drawPath(path(`M${x} ${y}q${2 + random() * 3} ${random() * 2 - 1} ${3 + random() * 5} ${random() * 3 - 1.5}`), ink('#6E5A34', 0.3, 0.35));
    }
  }, { density: 2, rank: 2 });

/** Card: coarser, scuffed, and rubbed through to the grey along its folds. */
export const cardVeil = (w: number, h: number, kind: 0 | 1): Sheet =>
  drawn(`veil-card-${w}-${h}-${kind}`, w, h, (canvas) => {
    canvas.clipRRect(round(0, 1, w, h - 1, 2), ClipOp.Intersect, true);
    const all = { x: 0, y: 0, w, h };
    const big = h > 80;
    texture(canvas, all, 'fine', '#1C1208', 0.5, 0.5, { seed: 8 + kind });
    texture(canvas, all, 'fine', '#FFF4DC', 1.8, 0.69, { seed: 31 + kind });
    texture(canvas, all, 'blotch', '#2A1A0A', 1, 0.52, { seed: 19 + kind * 5 });
    const random = seededFrom(`card ${kind}${w}`);
    canvas.drawRect(box(0, 0, w, h), big
      ? wash(0, 0, w, h, ['#FFFFFF33', '#FFFFFF08', '#00000033'], [0, 0.4, 1])
      : wash(0, 0, 0, h, ['#FFFFFF4A', '#FFFFFF10', '#00000000', '#0000004D'], [0, 0.12, 0.6, 1]));
    const lip = big ? 12 : 7;
    canvas.drawRect(box(0, 0, lip, h), wash(0, 0, lip, 0, ['#00000055', '#00000000']));
    if (big) {
      for (const y of [7, h - 8]) {
        canvas.drawRect(box(0, y, w, 0.8), ink('#000000', 0.18));
        canvas.drawRect(box(0, y + 0.8, w, 0.6), ink('#FFFFFF', 0.2));
      }
      // Bent once, at the corner, and flattened again.
      canvas.drawPath(path(`M${w} ${h * 0.7}Q${w - 22} ${h * 0.82} ${w - 30} ${h}`), ink('#FFFFFF', 0.2, 0.8));
      canvas.drawPath(path(`M${w} ${h * 0.7 + 1}Q${w - 21} ${h * 0.82 + 1} ${w - 29} ${h}`), ink('#000000', 0.2, 0.8));
    }
    for (let x = 4 + random() * 6; x < w - 8; x += 9 + random() * 32) {
      canvas.drawLine(x, 1.5, x + 3 + random() * 13, 1.5, ink('#FFF8E8', 0.25 + random() * 0.45, 0.9));
    }
  }, { density: 2, rank: 2 });

/** Moulded plastic, for the face of a cassette. The body only: the flap is smooth. */
export const plasticVeil = (w: number, h: number): Sheet =>
  drawn(`veil-plastic-${w}`, w, h, (canvas) => {
    const all = { x: 1, y: h * 0.135, w: w - 2, h: h * 0.86 };
    texture(canvas, all, 'fine', '#FFFFFF', 0.42, 0.5, { seed: 2 });
    texture(canvas, all, 'fine', '#D8CDB4', 3, 0.77, { seed: 40 });
  }, { density: 2.5, rank: 0 });
