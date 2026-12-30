import { ClipOp, type SkCanvas } from '@shopify/react-native-skia';

import { COURSES } from '../metrics';
import { C, mix } from '../palette';
import { seededFrom } from '../seed';
import { blurred, box, drawSheet, glow, grain, paintOf, pathOf, ramp, round, type Sheet } from './sheet';

/** Eight courses of brick under a good many coats of cream gloss. Laid one below another. */
export function wallSheet(width: number): Sheet {
  const w = Math.round(width);
  return drawSheet(`wall-${w}`, w, COURSES, (canvas) => {
    const random = seededFrom('clubhouse');
    canvas.drawRect(box(0, 0, w, COURSES), paintOf('#B3A689'));
    // The mortar is the rougher of the two, and shows only in the joints.
    grain(canvas, w, COURSES, '#B3A689', { freq: [0.5, 0.5], strength: 0.45, seed: 4 });
    const [long, tall] = [74, 22];
    for (let course = 0; course < COURSES / tall; course++) {
      const y = course * tall;
      // Every so often a course is begun with a cut brick.
      let x = course % 2 ? -long / 2 : -long * (course % 4 === 0 ? 0.92 : 1);
      while (x < w) {
        const own = long + (random() - 0.5) * 3;
        const [left, top, right, bottom] = [x + 1.2 + random() * 0.6, y + 1.2 + random() * 0.7, x + own - 1 - random() * 0.7, y + tall - 1 - random() * 0.6];
        const tone = mix(random() < 0.5 ? '#E4DAC2' : '#D8CDB2', '#C2B393', random() * 0.35);
        const [slip, dip] = [(random() - 0.5) * 1.1, (random() - 0.5) * 1.1];
        const face = `M${left + 1.6} ${top}L${right - 1.4} ${top + slip}Q${right} ${top + slip} ${right} ${top + 1.8}L${right + dip * 0.5} ${bottom - 1.6}Q${right} ${bottom} ${right - 1.8} ${bottom}L${left + 1.8} ${bottom + dip}Q${left} ${bottom} ${left} ${bottom - 2}L${left + slip * 0.5} ${top + 1.8}Q${left} ${top} ${left + 1.6} ${top}Z`;
        const path = pathOf(face);
        canvas.save();
        canvas.translate(0.9, 1.2);
        canvas.drawPath(path, paintOf('#6E6045', 0.55));
        canvas.restore();
        canvas.drawPath(path, paintOf(tone));
        canvas.drawPath(pathOf(`M${left + 0.8} ${bottom - 2}L${left + 0.8} ${top + 1}L${right - 2} ${top + 0.8 + slip}`), paintOf('#FFFBEC', 0.6, 0.8));
        canvas.drawPath(pathOf(`M${left + 2} ${bottom - 0.6 + dip}L${right - 0.7} ${bottom - 0.8}L${right - 0.7} ${top + 3}`), paintOf('#7D6E50', 0.34, 0.8));
        // Pits that the paint never filled.
        for (let pit = 0; pit < 3; pit++) {
          if (random() < 0.45) continue;
          const [px, py, r] = [left + 5 + random() * (right - left - 10), top + 4 + random() * (bottom - top - 8), 0.4 + random() * 0.8];
          canvas.drawCircle(px, py, r, paintOf('#6E6045', 0.5));
          canvas.drawCircle(px + 0.4, py + 0.5, r * 0.7, paintOf('#FFF9E6', 0.5));
        }
        x += own;
      }
    }
    grain(canvas, w, COURSES, '#D3C8AC', { freq: [0.5, 0.5], strength: 0.5, seed: 4 });
    grain(canvas, w, COURSES, '#D3C8AC', { freq: [0.02, 0.03], strength: 0.42, seed: 17 });
  }, { density: 2, opaque: true, rank: 0, stand: { colour: C.brick } });
}

/** Tongue-and-groove boards in claret gloss, with a gold bead along the foot (or the head, for the dado). */
export function panelSheet(width: number, height: number, bead: 'foot' | 'head'): Sheet {
  const [w, h] = [Math.round(width), Math.round(height)];
  return drawSheet(`panel-${w}-${h}-${bead}`, w, h, (canvas) => {
    const random = seededFrom(`panel-${bead}`);
    const [from, to] = bead === 'foot' ? [0, h - 7] : [7, h];
    canvas.drawRect(box(0, 0, w, h), paintOf(C.claret));
    const board = w / Math.round(w / 45);
    for (let x = 0; x < w - 1; x += board) {
      canvas.drawRect(box(x, from, board, to - from), paintOf(random() < 0.5 ? '#000000' : '#FF9A9A', random() * 0.08));
      canvas.drawRect(box(x, from, 9, to - from), ramp([x, 0], [x + 9, 0], ['rgba(30,0,6,0.6)', 'rgba(255,200,180,0.16)', 'rgba(255,190,180,0)'], [0.1, 0.32, 1]));
      canvas.drawRect(box(x + board - 5, from, 5, to - from), ramp([x + board - 5, 0], [x + board, 0], ['rgba(30,0,6,0)', 'rgba(30,0,6,0.5)'], [0, 1]));
      canvas.drawLine(x + 0.6, from, x + 0.6, to, paintOf('#1C0207', 0.85, 1.2));
      // Nail heads, filled and painted over.
      [from + 9 + random() * 4, to - 9 - random() * 4].forEach((y) => canvas.drawCircle(x + 14, y, 1.1, paintOf('#2A040B', 0.3)));
    }
    grain(canvas, w, h, C.claret, { freq: [0.035, 0.006], strength: 0.34, seed: 9 });
    grain(canvas, w, h, C.claret, { freq: [0.5, 0.02], strength: 0.1, seed: 2 });
    grain(canvas, w, h, C.claret, { freq: [0.02, 0.5], strength: 0.2, seed: 12 });
    canvas.drawRect(box(0, from, w, to - from), ramp([0, from], [0, to], bead === 'foot'
      ? ['rgba(255,220,200,0.10)', 'rgba(20,0,5,0)', 'rgba(20,0,5,0.34)']
      : ['rgba(20,0,5,0.36)', 'rgba(20,0,5,0)', 'rgba(20,0,5,0.3)'], [0, 0.4, 1]));
    const y = bead === 'foot' ? h - 7 : 0;
    canvas.drawRect(box(0, y, w, 7), ramp([0, y], [0, y + 7], ['#6F5313', '#E9CB79', '#C9A441', '#7E601B', '#4A3609'], [0, 0.28, 0.5, 0.82, 1]));
    canvas.translate(0, y);
    grain(canvas, w, 7, '#C9A441', { freq: [0.02, 0.5], strength: 0.2, seed: 12 });
  }, { density: 2, opaque: true, rank: 0, stand: { colour: C.claret } });
}

/** The board the hooks are screwed to: oak, planed long ago. */
export function boardSheet(width: number, h: number): Sheet {
  const w = Math.round(width);
  return drawSheet(`board-${w}-${h}`, w, h, (canvas) => {
    const all = round(0, 0, w, h, 1.6);
    canvas.save();
    canvas.translate(2, 4);
    canvas.drawRRect(all, blurred('#2A1A08', 0.6, 3));
    canvas.restore();
    canvas.drawRRect(all, paintOf(C.oak));
    canvas.save();
    canvas.clipRRect(all, ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), ramp([0, 0], [0, h], ['#9A6A3E', '#7E5330', '#6A4426', '#4F3119'], [0, 0.25, 0.75, 1]));
    grain(canvas, w, h, '#74492B', { freq: [0.006, 0.42], strength: 1, octaves: 4, seed: 31 });
    grain(canvas, w, h, '#74492B', { freq: [0.02, 1.1], strength: 0.5, seed: 8, blend: 'multiply' });
    // A knot or two, with the grain gone round them.
    const random = seededFrom(`board-${w}`);
    for (let x = 40 + random() * 90; x < w; x += 170 + random() * 120) {
      const y = h * (0.35 + random() * 0.3);
      for (let ring = 4; ring > 0; ring--) canvas.drawOval(box(x - ring * 2.4, y - ring * 0.9, ring * 4.8, ring * 1.8), paintOf('#3A210E', 0.22, 0.6));
      canvas.drawOval(box(x - 1.8, y - 0.9, 3.6, 1.8), paintOf('#2A1608', 0.75));
    }
    canvas.drawRect(box(0, 0, w, 1.4), paintOf('#F0C894', 0.42));
    canvas.drawRect(box(0, h - 2.2, w, 2.2), paintOf('#1E0F05', 0.45));
    canvas.restore();
  }, { pad: 8, density: 2, rank: 0, stand: { colour: C.oak } });
}

/** A brass coat hook: its plate and arm, which things hang in front of. `x` is its middle. */
export const hookSheet = (scale = 1): Sheet =>
  drawSheet(`hook-${scale}`, 16 * scale, 27 * scale, (canvas) => {
    canvas.scale(scale, scale);
    const plate = pathOf('M8 0.6C11 0.6 12.4 2.6 12.4 5V10.6C12.4 13.4 10.8 15.6 8 15.6C5.2 15.6 3.6 13.4 3.6 10.6V5C3.6 2.6 5 0.6 8 0.6Z');
    canvas.save();
    canvas.translate(0.9, 1.4);
    canvas.drawPath(plate, blurred('#1E0E02', 0.7, 0.9));
    canvas.restore();
    canvas.drawPath(plate, ramp([4, 0], [12, 14], ['#FBE8AC', '#D4AE52', '#9A7424', '#6E5012'], [0, 0.35, 0.75, 1]));
    canvas.drawPath(plate, paintOf('#523A0B', 0.8, 0.5));
    [3.6, 12.6].forEach((y, at) => {
      canvas.drawCircle(8, y, 1.35, paintOf('#7D5D1B'));
      canvas.drawCircle(7.8, y - 0.2, 1.05, paintOf('#E8CB7E'));
      const [dx, dy] = at ? [0.8, 0.4] : [0.5, -0.7];
      canvas.drawLine(8 - dx, y - dy, 8 + dx, y + dy, paintOf('#4A3408', 0.95, 0.42));
    });
    // The arm comes out and down, and turns up at the end.
    const arm = pathOf('M8 8C8 14 8 17 8 21');
    canvas.drawPath(arm, paintOf('#4F390C', 1, 4.4));
    canvas.drawPath(arm, paintOf('#C39A3C', 1, 3.1));
    canvas.drawPath(pathOf('M7.3 9C7.2 14 7.2 17 7.3 20'), paintOf('#FFF0BE', 0.9, 0.8));
  }, { pad: 3, density: 3, rank: 1 });

/** The turned-up end of the hook, which comes in front of whatever hangs on it. */
export const knobSheet = (scale = 1): Sheet =>
  drawSheet(`knob-${scale}`, 11 * scale, 11 * scale, (canvas) => {
    canvas.scale(scale, scale);
    canvas.drawCircle(6.5, 7.4, 4.5, blurred('#120702', 0.65, 1.3));
    canvas.drawCircle(5.5, 5.5, 4.7, paintOf('#5C4210'));
    canvas.drawCircle(5.5, 5.5, 4.4, glow(4, 3.6, 7, ['#FFF3C6', '#E0BC62', '#A67E2B', '#6A4C12'], [0, 0.3, 0.7, 1]));
    canvas.drawOval(box(2.9, 2.2, 2.6, 1.7), paintOf('#FFFFFF', 0.85));
    // Worn pale where the scarves go on and off.
    canvas.drawPath(pathOf('M8.9 7.2A4 4 0 0 1 5.4 9.4'), paintOf('#FFE6A0', 0.55, 0.6));
  }, { pad: 4, density: 3, rank: 1 });

/** A brass drawing pin, pushed through the wool. */
export const pinSheet = (): Sheet =>
  drawSheet('pin', 13, 13, (canvas) => {
    canvas.drawCircle(8, 8.6, 5.6, blurred('#120702', 0.7, 1.6));
    canvas.drawCircle(6.5, 6.5, 5.7, paintOf('#6B4D12'));
    canvas.drawCircle(6.5, 6.5, 5.4, glow(4.6, 4.2, 9, ['#FFF2C2', '#DDB95F', '#A9812D', '#77571A'], [0, 0.35, 0.75, 1]));
    canvas.drawCircle(6.5, 6.5, 3.2, paintOf('#7A5A1C', 0.35, 0.6));
    canvas.drawOval(box(3.2, 2.8, 3.2, 2), paintOf('#FFFFFF', 0.8));
  }, { pad: 5, density: 3, rank: 1 });

export interface Enamel {
  fill: string;
  line: string;
  /** Screws at each end, and where the rust has got in. */
  screws?: boolean;
  chips?: number;
  /** Pressed in, or another sign's turn: less light on it. */
  dull?: boolean;
}

function screw(canvas: SkCanvas, x: number, y: number, turn: number) {
  canvas.drawCircle(x + 0.5, y + 0.8, 3.2, paintOf('#000000', 0.5));
  canvas.drawCircle(x, y, 3, glow(x - 1, y - 1.2, 5, ['#FFFFFF', '#B9BFBA', '#5B625D'], [0, 0.5, 1]));
  canvas.save();
  canvas.rotate(turn, x, y);
  canvas.drawLine(x - 2, y, x + 2, y, paintOf('#2E332F', 0.95, 0.9));
  canvas.restore();
}

/** A vitreous enamel sign: domed steel, glassy, chipped to rust where it has been knocked. */
export function enamelSheet(width: number, height: number, name: string, { fill, line, screws, chips = 3, dull }: Enamel): Sheet {
  const [w, h] = [Math.round(width), Math.round(height)];
  return drawSheet(`enamel-${name}-${w}-${h}-${fill}-${line}-${dull ? 1 : 0}`, w, h, (canvas) => {
    const random = seededFrom(`enamel-${name}`);
    const r = Math.min(6, h * 0.14);
    const plate = round(0, 0, w, h, r);
    canvas.save();
    canvas.translate(1.4, 3.2);
    canvas.drawRRect(plate, blurred('#160602', dull ? 0.45 : 0.65, 2.4));
    canvas.restore();
    // The edge of the steel shows below.
    canvas.save();
    canvas.translate(0.2, 1.7);
    canvas.drawRRect(plate, paintOf(mix(fill, '#000000', 0.62)));
    canvas.restore();
    canvas.drawRRect(plate, paintOf(fill));
    canvas.save();
    canvas.clipRRect(plate, ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), ramp([0, 0], [0, h], ['rgba(255,255,255,0.26)', 'rgba(255,255,255,0.03)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.22)'], [0, 0.2, 0.55, 1]));
    const inset = h > 40 ? 3.6 : 2.8;
    canvas.drawRRect(round(inset, inset, w - inset * 2, h - inset * 2, r * 0.7), paintOf(line, 0.95, 1.3));
    // The windows opposite, reflected.
    [[0.1, 0.09], [0.21, 0.03]].forEach(([at, wide]) => {
      canvas.drawPath(pathOf(`M${w * at + h * 0.5} 0H${w * (at + wide) + h * 0.5}L${w * (at + wide)} ${h}H${w * at}Z`), paintOf('#FFFFFF', dull ? 0.03 : 0.08));
    });
    grain(canvas, w, h, fill, { freq: [0.03, 0.05], strength: 0.22, seed: w % 30 });
    canvas.restore();
    for (let chip = 0; chip < chips; chip++) {
      const edge = Math.floor(random() * 4);
      const [x, y] = [edge === 1 ? w - 0.6 : edge === 3 ? 0.6 : random() * w, edge === 0 ? 0.6 : edge === 2 ? h - 0.6 : random() * h];
      const size = 1.3 + random() * 2.6;
      const blot = (grow: number) => {
        const points = Array.from({ length: 11 }, (_, at) => {
          const angle = (at / 11) * Math.PI * 2;
          const far = size * grow * (0.78 + ((Math.sin(at * 5.3 + chip * 3.7) + 1) / 2) * 0.34);
          return `${x + Math.cos(angle) * far * 1.35} ${y + Math.sin(angle) * far}`;
        });
        return pathOf(`M${points.join('L')}Z`);
      };
      canvas.save();
      canvas.clipRRect(round(-0.4, -0.4, w + 0.8, h + 1.4, r), ClipOp.Intersect, true);
      canvas.drawPath(blot(1.25), paintOf(mix(fill, '#FFFFFF', 0.45), 0.8));
      canvas.drawPath(blot(1), paintOf('#2A1712'));
      canvas.drawPath(blot(0.6), paintOf('#7E3B1B', 0.9));
      canvas.restore();
    }
    if (screws) {
      screw(canvas, 11, h / 2, 28);
      screw(canvas, w - 11, h / 2, -52);
    }
    if (dull) canvas.drawRRect(plate, paintOf('#1A0508', 0.12));
  }, { pad: 8, density: 2.5, rank: 0, stand: { colour: fill, radius: 5 } });
}
