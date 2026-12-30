import { ClipOp, PointMode, type SkCanvas } from '@shopify/react-native-skia';

import { C, mix } from '../palette';
import { seededFrom } from '../seed';
import { box, glow, ink, path, round, soft, texture, wash } from './brush';
import { drawn, type Sheet } from './drawn';
import type { Faces } from './faces';
import { print } from './writing';

/** The lines of growth in a sawn board: long streaks, and a few arches where the saw went near the heart. */
function sawn(canvas: SkCanvas, w: number, h: number, along: 'x' | 'y', seed: string, dark: string, light: string, strength: number) {
  const random = seededFrom(seed);
  const area = { x: 0, y: 0, w, h };
  const number = Math.floor(random() * 200);
  texture(canvas, area, along === 'x' ? 'along' : 'down', dark, 2.1 * strength, 0.47, { seed: number });
  texture(canvas, area, along === 'x' ? 'along' : 'down', light, 1.3 * strength, 0.54, { seed: number + 7 });
  const [long, wide] = along === 'x' ? [w, h] : [h, w];
  canvas.save();
  if (along === 'y') {
    canvas.translate(w, 0);
    canvas.rotate(90, 0, 0);
  }
  const hearts = Math.max(1, Math.round(long / 420));
  for (let one = 0; one < hearts; one++) {
    const tip = (long / hearts) * (one + 0.25 + random() * 0.5);
    const middle = wide * (0.3 + random() * 0.4);
    const reach = Math.min(wide * 0.42, 46);
    for (let ring = 0; ring < 7; ring++) {
      const share = (ring + 0.4 + random() * 0.5) / 7;
      const half = reach * share;
      const start = tip - 150 * share - random() * 14;
      canvas.drawPath(
        path(`M${start + 380} ${middle - half}C${start + 150} ${middle - half * 1.04} ${start} ${middle - half * 0.7} ${start} ${middle}C${start} ${middle + half * 0.74} ${start + 160} ${middle + half * 1.06} ${start + 380} ${middle + half * 1.02}`),
        ink(dark, 0.16 + random() * 0.16, 0.6 + random() * 1.1),
      );
    }
  }
  // Pores: hundreds, laid in a few lots, those of about the same weight together.
  const lots = new Map<number, { alpha: number; thick: number; ends: { x: number; y: number }[] }>();
  const pores = Math.min(260, Math.round((long * wide) / 700));
  for (let at = 0; at < pores; at++) {
    const [x, y] = [random() * long, random() * wide];
    const to = x + 3 + random() * 11;
    const [alpha, thick] = [Math.floor(random() * 6), Math.floor(random() * 3)];
    const lot = lots.get(alpha * 3 + thick) ?? { alpha: 0.16 + alpha * 0.04, thick: 0.57 + thick * 0.13, ends: [] };
    lot.ends.push({ x, y }, { x: to, y });
    lots.set(alpha * 3 + thick, lot);
  }
  lots.forEach(({ alpha, thick, ends }) => canvas.drawPoints(PointMode.Lines, ends, ink(dark, alpha, thick)));
  canvas.restore();
}

/** The back of the cabinet: three boards standing up, in the dark. */
export const backSheet = (w: number, h: number): Sheet =>
  drawn(`back-${w}-${h}`, w, h, (canvas) => {
    const boards = Math.max(3, Math.round(w / 150));
    const wide = w / boards;
    for (let at = 0; at < boards; at++) {
      canvas.save();
      canvas.translate(at * wide, 0);
      canvas.clipRect(box(0, 0, wide, h), ClipOp.Intersect, false);
      canvas.drawRect(box(0, 0, wide, h), ink(mix('#3B2414', at % 2 ? '#4A2E19' : '#2F1C0F', 0.45)));
      sawn(canvas, wide, h, 'y', `board ${at}`, '#160A03', '#7A5030', 0.85);
      canvas.drawRect(box(0, 0, 1.4, h), ink('#0C0501', 0.85));
      canvas.drawRect(box(1.4, 0, 0.7, h), ink('#B98350', 0.18));
      canvas.restore();
    }
    // It gets darker away from the room.
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, w, 0, ['#0A0400B0', '#0A040022', '#0A040030', '#0A0400C0'], [0, 0.18, 0.75, 1]));
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, 0, h, ['#0A040070', '#0A040020', '#0A040060'], [0, 0.3, 1]));
  }, { density: 1, opaque: true, rank: 0, stand: { colour: '#21130A' } });

/** A board seen along its front edge: a shelf, or the side of the cabinet. */
export const boardSheet = (w: number, h: number, seed: string, upright = false): Sheet =>
  drawn(`board-${w}-${h}-${seed}`, w, h, (canvas) => {
    canvas.save();
    canvas.translate(0, upright ? 0 : 7);
    canvas.drawRect(box(0, 0, w, h), soft('#050100', 0.8, 6));
    canvas.restore();
    canvas.save();
    canvas.clipRect(box(0, 0, w, h), ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), upright
      ? wash(0, 0, w, 0, [mix(C.plank, '#FFE0B0', 0.12), C.plank, C.plankDark])
      : wash(0, 0, 0, h, [mix(C.plankLight, '#FFE0B0', 0.16), C.plankLight, C.plank, C.plankDark], [0, 0.12, 0.6, 1]));
    sawn(canvas, w, h, upright ? 'y' : 'x', seed, '#4A2A12', '#E0B07A', 0.8);
    // A rounded front edge that hands have polished.
    if (upright) canvas.drawRect(box(w - 1.4, 0, 1.4, h), ink('#1E0D04', 0.8));
    else {
      canvas.drawRect(box(0, 0, w, 1.2), ink('#FFE3B4', 0.6));
      canvas.drawRect(box(0, 1.2, w, 1), ink('#FFE3B4', 0.2));
      canvas.drawRect(box(0, h - 3, w, 3), wash(0, h - 3, 0, h, ['#1E0D0400', '#1E0D04CC']));
    }
    const random = seededFrom(`dents ${seed}`);
    for (let at = 0; at < 4; at++) {
      const [x, y] = [random() * w, random() * h];
      canvas.drawLine(x, y, x + 2 + random() * 5, y + random() * 1.6, ink('#2A1306', 0.5, 0.9));
      canvas.drawLine(x, y + 0.9, x + 2 + random() * 5, y + 0.9 + random() * 1.6, ink('#FFE3B4', 0.3, 0.6));
    }
    canvas.restore();
  }, { pad: 14, density: 2, rank: 1, stand: { colour: C.plank } });

/** What the light in the room does to the whole cabinet. */
export const lightSheet = (w: number, h: number): Sheet =>
  drawn(`light-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRect(box(0, 0, w, h), glow(w * 0.24, h * 0.02, Math.max(w, h) * 0.8, ['#FFD9A02E', '#FFD9A00C', '#00000000'], [0, 0.4, 1]));
  }, { density: 0.5, rank: 2 });

export interface DeckPlan {
  w: number;
  h: number;
  slot: { x: number; y: number; w: number; h: number };
  readout: { x: number; y: number; w: number; h: number };
}

/** The recorder: folded steel lid, a plastic front, the mouth the tape goes in, and the glass over its display. */
export const deckSheet = ({ w, h, slot, readout }: DeckPlan, faces: Faces | null): Sheet =>
  drawn(`deck-${w}-${h}-${slot.w}-${readout.x}-${readout.w}-${!!faces}`, w, h, (canvas) => {
    const front = path(`M4 0H${w - 4}Q${w} 0 ${w} 4V${h - 3}Q${w} ${h} ${w - 3} ${h}H3Q0 ${h} 0 ${h - 3}V4Q0 0 4 0Z`);
    // Four rubber feet, two of them out of sight.
    for (const x of [20, w - 48]) {
      canvas.drawRect(box(x, h - 1, 28, 6), wash(0, h, 0, h + 5, ['#1A1A1B', '#050505']));
      canvas.drawRect(box(x - 6, h + 3, 40, 3), soft('#000000', 0.8, 2));
    }
    canvas.save();
    canvas.translate(0, 5);
    canvas.drawPath(front, soft('#050100', 0.75, 7));
    canvas.restore();
    canvas.drawPath(front, wash(0, 0, 0, h, ['#4B4D53', '#2C2E32', '#232428', '#1A1B1E', '#0E0F10'], [0, 0.09, 0.4, 0.88, 1]));
    canvas.save();
    canvas.clipPath(front, ClipOp.Intersect, true);
    texture(canvas, { x: 0, y: 0, w, h }, 'fine', '#FFFFFF', 0.34, 0.5, { seed: 41 });
    // The lid: brushed, and folded over the front.
    canvas.drawRect(box(0, 0, w, 6.4), wash(0, 0, 0, 6.4, ['#F2F2EE', '#C6C7C4', '#8A8B8A', '#6A6B6B'], [0, 0.3, 0.8, 1]));
    texture(canvas, { x: 0, y: 0, w, h: 6.4 }, 'along', '#3A3B3B', 1.5, 0.45, { seed: 12 });
    canvas.drawRect(box(0, 6.4, w, 1.4), ink('#000000', 0.75));
    canvas.drawRect(box(0, 0, w, h), glow(w * 0.2, 0, w * 0.8, ['#FFFFFF1C', '#FFFFFF00']));
    // The line where the lower panel meets the upper.
    const seam = slot.y + slot.h + 4;
    canvas.drawRect(box(0, seam, w, 0.9), ink('#000000', 0.8));
    canvas.drawRect(box(0, seam + 0.9, w, 0.6), ink('#FFFFFF', 0.12));
    canvas.restore();
    // The mouth.
    canvas.drawRRect(round(slot.x - 2.4, slot.y - 2.4, slot.w + 4.8, slot.h + 4.8, 4), wash(0, slot.y, 0, slot.y + slot.h, ['#0A0A0B', '#4A4C51']));
    canvas.drawRRect(round(slot.x, slot.y, slot.w, slot.h, 2.6), ink('#020202'));
    canvas.save();
    canvas.clipRRect(round(slot.x, slot.y, slot.w, slot.h, 2.6), ClipOp.Intersect, true);
    // The door, pushed up out of the way: its lower edge shows, and the rollers behind.
    canvas.drawRect(box(slot.x, slot.y, slot.w, 3.6), wash(0, slot.y, 0, slot.y + 3.6, ['#17181A', '#3C3E43', '#111112']));
    for (const x of [slot.x + slot.w * 0.24, slot.x + slot.w * 0.7]) canvas.drawRect(box(x, slot.y + slot.h - 3, 22, 3), ink('#26272A'));
    canvas.restore();
    // Smoked glass over the read-out.
    const { x, y, w: rw, h: rh } = readout;
    canvas.drawRRect(round(x - 1.6, y - 1.6, rw + 3.2, rh + 3.2, 3), ink('#000000', 0.9));
    canvas.drawRRect(round(x - 1.6, y - 0.8, rw + 3.2, rh + 3.2, 3), ink('#FFFFFF', 0.15, 0.7));
    canvas.drawRRect(round(x, y, rw, rh, 2), wash(0, y, 0, y + rh, ['#020908', C.readoutGlass, '#0A1E1C']));
    if (faces) {
      const room = readout.x - 172;
      // What it is, beside the clock, where there is any beside.
      if (room > 100) {
        print(canvas, faces.print, 'VIDEO CASSETTE', readout.x - 12, readout.y + 13, 6.4, '#C9CBC8', { track: 1.1, align: 'right', alpha: 0.8 });
        print(canvas, faces.print, 'RECORDER', readout.x - 12, readout.y + 22, 6.4, '#C9CBC8', { track: 1.1, align: 'right', alpha: 0.8 });
      }
    }
    // Louvres, on a machine wide enough to have a side to it.
    const [from, to] = [slot.x + slot.w + 26, w - 64];
    for (let x = from; to - from > 60 && x < to; x += 8) {
      canvas.drawRRect(round(x, slot.y + 4, 3.4, slot.h - 8, 1.7), wash(x, 0, x + 3.4, 0, ['#000000', '#0B0C0D', '#4C4E54']));
    }
  }, { pad: 18, density: 2.5, rank: 1, stand: { colour: C.deck, radius: 4 } });

/** The door of the mouth, shut because there is nothing in it. */
export const doorSheet = (w: number, h: number): Sheet =>
  drawn(`door-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRRect(round(0, 0, w, h, 2.6), wash(0, 0, 0, h, ['#3C3E43', '#2A2C30', '#1C1D20']));
    texture(canvas, { x: 0, y: 0, w, h }, 'fine', '#FFFFFF', 0.34, 0.5, { seed: 8 });
    canvas.drawRect(box(2, 0.6, w - 4, 0.8), ink('#FFFFFF', 0.3));
    canvas.drawRRect(round(w * 0.2, h - 11, w * 0.6, 5, 2.5), ink('#000000', 0.55));
    canvas.drawRRect(round(w * 0.2, h - 10.4, w * 0.6, 5, 2.5), ink('#FFFFFF', 0.14, 0.7));
  }, { density: 3, rank: 0, stand: { colour: '#2A2C30', radius: 2 } });

/** A key: `steel` is the big one on the shelf, `black` those of the machine. */
export type KeyMetal = 'steel' | 'black';
const METALS: Record<KeyMetal, { top: string; face: string; foot: string; side: string }> = {
  steel: { top: '#F4F4F0', face: '#D0D0CA', foot: '#A6A6A0', side: '#55554F' },
  black: { top: '#66686E', face: '#45474C', foot: '#323338', side: '#0A0A0B' },
};
/** How far it stands up from the panel, and so how far it goes down. */
export const KEY_DEEP = 4;

export function keySheet(w: number, h: number, metal: KeyMetal, down: boolean): Sheet {
  const { top, face, foot, side } = METALS[metal];
  const r = Math.min(5, h * 0.13);
  return drawn(`key-${w}-${h}-${metal}-${down}`, w, h + KEY_DEEP, (canvas) => {
    const y = down ? KEY_DEEP - 1 : 0;
    if (!down) {
      canvas.save();
      canvas.translate(1, KEY_DEEP + 3);
      canvas.drawRRect(round(0, 0, w, h, r), soft('#000000', 0.6, 4));
      canvas.restore();
    }
    canvas.drawRRect(round(0, y + 1, w, h + KEY_DEEP - y - 1, r), ink(side));
    canvas.drawRRect(round(0, y, w, h, r), wash(0, y, 0, y + h, [mix(top, '#FFFFFF', 0.5), top, face, foot], [0, 0.1, 0.5, 1]));
    canvas.save();
    canvas.clipRRect(round(1, y + 1.3, w - 2, h - 2.3, r - 0.6), ClipOp.Intersect, true);
    canvas.drawRect(box(0, y, w, h), wash(0, y, 0, y + h, [top, face, face, foot], [0, 0.18, 0.6, 1]));
    if (metal === 'steel') {
      // Brushed, with the window running across it.
      texture(canvas, { x: 0, y, w, h }, 'along', '#4C4C46', 1.1, 0.47, { seed: 19 });
      texture(canvas, { x: 0, y, w, h }, 'along', '#FFFFFF', 1.5, 0.52, { seed: 27 });
      canvas.drawRect(box(0, y, w, h), wash(0, y, w, y + h, ['#FFFFFF66', '#FFFFFF00', '#FFFFFF40', '#0000002A'], [0.05, 0.3, 0.55, 1]));
    } else texture(canvas, { x: 0, y, w, h }, 'fine', '#FFFFFF', 0.3, 0.5, { seed: 14 });
    canvas.restore();
    // Dished, for a fingertip.
    canvas.drawRRect(round(3.5, y + 3.5, w - 7, h - 7, Math.max(1, r - 2)), wash(0, y + 3, 0, y + h - 3, ['#0000001F', '#00000000', '#FFFFFF24']));
  }, { pad: 12, density: 2.5, rank: 1, stand: { colour: face, radius: r } });
}

/**
 * One of the sheet of stickers that comes with a blank tape, which is what the
 * card's buttons are. `accent` is the tape's own colour; `solid` for the one that counts.
 */
export const stickerSheet = (w: number, h: number, accent: string, solid: boolean, down: boolean): Sheet =>
  drawn(`sticker-${w}-${h}-${accent}-${solid}-${down}`, w, h, (canvas) => {
    // Pressed, the corner that had begun to lift goes flat.
    const curl = down ? 0 : 7;
    const r = 3.4;
    const shape = path(`M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - Math.max(r, curl)}${curl ? `L${w - curl} ${h}` : `Q${w} ${h} ${w - r} ${h}`}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`);
    canvas.save();
    canvas.translate(0.6, down ? 0.8 : 2.2);
    canvas.drawPath(shape, soft('#2A1A08', down ? 0.5 : 0.55, down ? 0.8 : 1.8));
    canvas.restore();
    canvas.drawPath(shape, ink('#FBF6E8'));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    if (solid) {
      canvas.drawRect(box(2.4, 2.4, w - 4.8, h - 4.8), ink('#BE3322'));
      canvas.drawRect(box(2.4, h - 7.4, w - 4.8, 1.2), ink('#FBF6E8', 0.85));
      canvas.drawPath(path(`M2.4 2.4h13l-9 ${h - 4.8}h-4Z`), ink('#8F2114'));
    } else {
      canvas.drawRect(box(0, 0, w, 4.6), ink(accent));
      canvas.drawRect(box(0, 6, w, 1), ink(accent, 0.6));
      canvas.drawRect(box(0, h - 2.4, w, 2.4), ink(mix(accent, '#101820', 0.42)));
    }
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, w * 0.7, h, ['#FFFFFF33', '#FFFFFF00', '#3A2A1016']));
    canvas.restore();
    if (curl) {
      canvas.drawPath(path(`M${w} ${h - curl}L${w - curl} ${h}Q${w - curl * 1.05} ${h - curl * 0.75} ${w - curl * 0.7} ${h - curl * 0.96}Z`), wash(w - curl, h - curl, w, h, ['#FFFFFF', '#CFC6B0']));
    }
  }, { pad: 6, density: 3, rank: 0, stand: { colour: solid ? '#BE3322' : '#FBF6E8', radius: 3 } });

/** Embossed plastic tape: the letters are punched up from behind, and go white where the plastic is stretched. */
export function dymoSheet(lines: { text: string; pitch: number; size: number; w: number }[], h: number, colour: string, faces: Faces, seed: string): Sheet {
  const w = Math.max(...lines.map((line) => line.w));
  const name = ['dymo', ...lines.map((line) => `${line.text}:${line.size}:${line.w}`), h, colour].join('/');
  return drawn(name, w, h * lines.length, (canvas) => {
    const random = seededFrom(`${seed} ${lines[0].text}`);
    lines.forEach((line, row) => {
      canvas.save();
      canvas.translate(0, row * h);
      const cut = () => (random() - 0.5) * 2.2;
      const [a, b] = [cut(), cut()];
      const strip = path(`M${1 + a} 0.6H${line.w - 1 + b}L${line.w - 1 - b} ${h - 0.6}H${1 - a}Z`);
      canvas.save();
      canvas.translate(0.8, 2);
      canvas.drawPath(strip, soft('#000000', 0.7, 1.6));
      canvas.restore();
      canvas.drawPath(strip, wash(0, 0, 0, h, [mix(colour, '#FFFFFF', 0.34), colour, colour, mix(colour, '#000000', 0.35)], [0, 0.14, 0.8, 1]));
      canvas.save();
      canvas.clipPath(strip, ClipOp.Intersect, true);
      // Gloss along the upper third.
      canvas.drawRect(box(0, h * 0.16, line.w, h * 0.17), ink('#FFFFFF', 0.15));
      canvas.drawRect(box(0, h - 1.6, line.w, 0.6), ink('#FFFFFF', 0.14));
      const base = h / 2 + line.size * 0.355;
      [...line.text].forEach((letter, at) => {
        if (letter === ' ') return;
        const x = line.pitch * (at + 1);
        const y = base + (random() - 0.5) * 0.7;
        const hard = 0.8 + random() * 0.2;
        // The plastic stands up round each letter.
        canvas.drawRRect(round(x - line.pitch * 0.46, h / 2 - line.size * 0.56, line.pitch * 0.92, line.size * 1.12, 2), soft('#FFFFFF', 0.1, 1.4));
        print(canvas, faces.print, letter, x + 0.5, y + 1, line.size, '#000000', { align: 'middle', alpha: 0.45 });
        print(canvas, faces.print, letter, x, y, line.size, '#F6F4EE', { align: 'middle', alpha: hard });
      });
      canvas.restore();
      canvas.restore();
    });
  }, { pad: 6, density: 3, rank: 0, stand: { colour } });
}

/** A yellow sticky note, its foot curling. With a corner to point at something above it if `point` is given. */
export const noteSheet = (w: number, h: number, point: number | null): Sheet =>
  drawn(`note-${w}-${h}-${point}`, w, h, (canvas) => {
    const top = point === null ? 'H' + w : `H${point - 6}L${point} -8L${point + 6} 0H${w}`;
    const shape = path(`M0 0${top}L${w - 0.6} ${h - 5}Q${w * 0.8} ${h - 1} ${w * 0.55} ${h - 0.4}Q${w * 0.25} ${h + 0.4} 0.8 ${h - 1}Z`);
    canvas.save();
    canvas.translate(1.4, 3.4);
    canvas.drawPath(shape, soft('#000000', 0.6, 2.8));
    canvas.restore();
    canvas.drawPath(shape, wash(0, 0, w * 0.3, h, ['#F0E63A', C.note, '#FBF678', '#EDE43C'], [0, 0.35, 0.8, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    texture(canvas, { x: 0, y: -8, w, h: h + 8 }, 'fine', '#6E6400', 0.4, 0.5, { seed: 31 });
    // Where the gum is.
    canvas.drawRect(box(0, 0, w, Math.min(9, h * 0.25)), wash(0, 0, 0, 9, ['#8A7E0030', '#8A7E0000']));
    canvas.restore();
  }, { pad: 10, density: 3, rank: 0, stand: { colour: C.note } });

/** The ruled card that comes in the box with a tape. */
export const cardSheet = (w: number, h: number, rules: readonly number[]): Sheet =>
  drawn(`card-${w}-${h}-${rules.join('.')}`, w, h, (canvas) => {
    const shape = path(`M0 0H${w}V${h - 5}Q${w} ${h} ${w - 5} ${h}H5Q0 ${h} 0 ${h - 5}Z`);
    canvas.save();
    canvas.translate(2, 6);
    canvas.drawPath(shape, soft('#000000', 0.7, 7));
    canvas.restore();
    canvas.drawPath(shape, wash(0, 0, 0, h, ['#E4DABF', C.card, C.card, '#E8DDC2'], [0, 0.12, 0.8, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    texture(canvas, { x: 0, y: 0, w, h }, 'fine', '#6B5426', 0.42, 0.5, { seed: 6 });
    // Somebody's tea, once.
    const [cx, cy] = [w * 0.82, h * 0.46];
    canvas.drawCircle(cx, cy, 31, ink('#8A6A34', 0.13, 2.4));
    canvas.drawArc(box(cx - 31, cy - 31, 62, 62), 200, 130, false, ink('#8A6A34', 0.16, 3.4));
    canvas.drawCircle(cx, cy, 30, ink('#8A6A34', 0.035));
    rules.forEach((y) => canvas.drawRect(box(14, y, w - 28, 0.7), ink('#7FA3B5', 0.75)));
    // In the shade of the cassette lying on it.
    canvas.drawRect(box(0, 0, w, 26), wash(0, 0, 0, 26, ['#2A1A0899', '#2A1A0800']));
    canvas.drawRect(box(0, h - 1.4, w, 1.4), ink('#A8966C', 0.7));
    canvas.restore();
  }, { pad: 18, density: 1.5, rank: 0, stand: { colour: C.card, radius: 4 } });

/** Clear sticky tape, for covering the hole up again. */
export const sellotapeSheet = (w: number, h: number): Sheet =>
  drawn(`sellotape-${w}-${h}`, w, h, (canvas) => {
    let teeth = 'M1 0';
    for (let y = 0; y < h; y += 2) teeth += `L${y % 4 ? 0 : 1.6} ${y + 1}`;
    teeth += `L1 ${h}H${w - 1}`;
    for (let y = h; y > 0; y -= 2) teeth += `L${y % 4 ? w : w - 1.6} ${y - 1}`;
    const strip = path(`${teeth}L${w - 1} 0Z`);
    canvas.drawPath(strip, soft('#000000', 0.35, 1.4));
    canvas.drawPath(strip, ink('#E9DDAE', 0.5));
    canvas.save();
    canvas.clipPath(strip, ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, w, h, ['#FFFFFF99', '#FFFFFF11', '#FFFFFF55', '#FFFFFF08'], [0, 0.3, 0.6, 1]));
    canvas.restore();
  }, { pad: 4, density: 3 });

export interface TellyPlan {
  w: number;
  h: number;
  screen: { x: number; y: number; w: number; h: number };
}

/** The outline of a tube: flat along the middle of each side, and bowed. */
const tube = (x: number, y: number, w: number, h: number, bow: number) =>
  path(`M${x + bow * 3} ${y}Q${x + w / 2} ${y - bow} ${x + w - bow * 3} ${y}Q${x + w} ${y} ${x + w} ${y + bow * 3}Q${x + w + bow} ${y + h / 2} ${x + w} ${y + h - bow * 3}Q${x + w} ${y + h} ${x + w - bow * 3} ${y + h}Q${x + w / 2} ${y + h + bow} ${x + bow * 3} ${y + h}Q${x} ${y + h} ${x} ${y + h - bow * 3}Q${x - bow} ${y + h / 2} ${x} ${y + bow * 3}Q${x} ${y} ${x + bow * 3} ${y}Z`);

/** A portable of about 1985: veneer case, a black surround, tuning knobs and a grille. `AERIAL` of it stands above. */
export const AERIAL = 44;
export const tellySheet = ({ w, h, screen }: TellyPlan): Sheet =>
  drawn(`telly-${w}-${h}`, w, h, (canvas) => {
    // Two rods of an indoor aerial, one of them bent from being moved about.
    const foot = w * 0.42;
    for (const [x, y, bend] of [[foot - 104, -AERIAL + 6, 0], [foot + 92, -AERIAL + 14, 7]] as const) {
      canvas.drawPath(path(`M${foot} 2Q${(foot + x) / 2 + bend} ${y / 2 + bend * 2} ${x} ${y}`), ink('#1A1B1D', 1, 3));
      canvas.drawPath(path(`M${foot - 0.6} 1.4Q${(foot + x) / 2 + bend - 0.6} ${y / 2 + bend * 2 - 0.6} ${x - 0.6} ${y - 0.6}`), ink('#D9DBDC', 0.95, 1.2));
      canvas.drawCircle(x, y, 2.6, ink('#C9CBCC'));
    }
    canvas.drawPath(path(`M${foot - 22} 1Q${foot} -15 ${foot + 22} 1Z`), wash(0, -10, 0, 1, ['#55575C', '#17181A']));
    const shell = path(`M7 0H${w - 7}Q${w} 0 ${w} 7V${h - 5}Q${w} ${h} ${w - 5} ${h}H5Q0 ${h} 0 ${h - 5}V7Q0 0 7 0Z`);
    canvas.save();
    canvas.translate(2, 8);
    canvas.drawPath(shell, soft('#050100', 0.8, 9));
    canvas.restore();
    canvas.save();
    canvas.clipPath(shell, ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, 0, h, ['#A8713F', '#8A5730', '#6B4022']));
    sawn(canvas, w, h, 'x', 'telly', '#3A1D0B', '#D9A06A', 0.8);
    canvas.drawRect(box(0, 0, w, 1.4), ink('#FFE3B4', 0.6));
    canvas.restore();
    const [ix, iy, iw, ih] = [9, 9, w - 18, h - 18];
    canvas.drawRRect(round(ix, iy, iw, ih, 5), wash(0, iy, 0, iy + ih, ['#0D0D0E', '#2B2C2F', '#1B1C1E']));
    canvas.drawRRect(round(ix + 0.6, iy + 0.6, iw - 1.2, ih - 1.2, 5), ink('#D8DAD8', 0.32, 1));
    canvas.save();
    canvas.clipRRect(round(ix, iy, iw, ih, 5), ClipOp.Intersect, true);
    texture(canvas, { x: 0, y: 0, w, h }, 'fine', '#FFFFFF', 0.3, 0.5, { seed: 3 });
    canvas.restore();
    const { x, y, w: sw, h: sh } = screen;
    canvas.drawPath(tube(x - 7, y - 7, sw + 14, sh + 14, 5), wash(0, y - 7, 0, y + sh + 7, ['#000000', '#101011', '#3B3D41']));
    canvas.drawPath(tube(x, y, sw, sh, 4), ink('#0A1050'));
    // The panel: two knobs, and the grille over the speaker.
    const px = x + sw + 14;
    const pw = w - 9 - px - 7;
    const c = px + pw / 2;
    const r = Math.min(19, pw * 0.34);
    [y + r + 3, y + r * 3 + 17].forEach((cy, at) => {
      canvas.drawCircle(c, cy, r + 4, ink('#0B0B0C'));
      for (let tick = 0; tick < 12; tick++) {
        const angle = (tick / 12) * Math.PI * 2;
        canvas.drawLine(c + Math.cos(angle) * (r + 1.4), cy + Math.sin(angle) * (r + 1.4), c + Math.cos(angle) * (r + 3.2), cy + Math.sin(angle) * (r + 3.2), ink('#D6D2C2', 0.7, 0.7));
      }
      canvas.drawCircle(c + 1, cy + 3, r, soft('#000000', 0.8, 2.4));
      canvas.drawCircle(c, cy, r, glow(c - r * 0.4, cy - r * 0.5, r * 2, ['#E8E8E4', '#A2A3A1', '#4B4C4E']));
      canvas.drawCircle(c, cy, r * 0.72, glow(c - r * 0.2, cy - r * 0.3, r * 1.5, ['#C6C7C5', '#8B8C8C', '#606163']));
      canvas.save();
      canvas.rotate(at === 0 ? 34 : -62, c, cy);
      canvas.drawRRect(round(c - r * 0.16, cy - r * 0.94, r * 0.32, r * 1.88, 1.6), wash(c - 3, 0, c + 3, 0, ['#F4F4F0', '#7C7D7E']));
      canvas.restore();
    });
    const from = y + r * 4 + 32;
    for (let gy = from; gy < y + sh - 4; gy += 5.4) {
      canvas.drawRRect(round(px, gy, pw, 2.7, 1.3), ink('#000000', 0.95));
      canvas.drawRect(box(px + 1, gy + 2.8, pw - 2, 0.6), ink('#FFFFFF', 0.2));
    }
  }, { pad: 50, density: 1.5, rank: 1, stand: { colour: '#7A4B28', radius: 6 } });

/** The picture when there is no picture: blue, with the lines of the tube across it. */
export const blueSheet = (w: number, h: number): Sheet =>
  drawn(`blue-${w}-${h}`, w, h, (canvas) => {
    canvas.clipPath(tube(0, 0, w, h, 4), ClipOp.Intersect, true);
    canvas.drawRect(box(-4, -4, w + 8, h + 8), glow(w * 0.48, h * 0.45, w * 0.72, ['#3550E0', C.osd, '#0F1C78'], [0, 0.55, 1]));
    for (let y = 0; y < h + 4; y += 2.4) canvas.drawRect(box(-4, y, w + 8, 0.9), ink('#060C40', 0.22));
    texture(canvas, { x: -4, y: -4, w: w + 8, h: h + 8 }, 'along', '#BFD0FF', 0.8, 0.58, { seed: 4 });
  }, { pad: 5, density: 1, rank: 1, stand: { colour: C.osd, radius: 10 } });

/** What the room does on the glass. */
export const tubeSheet = (w: number, h: number): Sheet =>
  drawn(`tube-${w}-${h}`, w, h, (canvas) => {
    canvas.clipPath(tube(0, 0, w, h, 4), ClipOp.Intersect, true);
    canvas.drawPath(path(`M${w * 0.07} ${h * 0.08}Q${w * 0.3} ${h * 0.03} ${w * 0.5} ${h * 0.05}Q${w * 0.3} ${h * 0.24} ${w * 0.1} ${h * 0.56}Q${w * 0.04} ${h * 0.3} ${w * 0.07} ${h * 0.08}Z`), wash(0, 0, w * 0.3, h * 0.5, ['#FFFFFF38', '#FFFFFF05']));
    canvas.drawRect(box(-5, -5, w + 10, h + 10), glow(w / 2, h / 2, w * 0.66, ['#00000000', '#00000000', '#00000070'], [0, 0.66, 1]));
  }, { pad: 5, density: 1, rank: 2 });
