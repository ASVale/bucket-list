import { ClipOp, type SkCanvas } from '@shopify/react-native-skia';

import { C, mix } from '../palette';
import type { Look } from '../pattern';
import { seededFrom } from '../seed';
import { blurred, box, drawSheet, glow, grain, paintOf, pathOf, ramp, type Sheet, underpaint } from './sheet';

export type TagStock = 'manila' | 'yellow';

/** A luggage tag's outline: shoulders cut, foot a little rubbed. */
function tagShape(w: number, h: number, wear: number): string {
  const cut = Math.min(w * 0.24, 34);
  const [a, b] = [wear * 1.4, (1 - wear) * 1.4];
  return `M${cut} 0.4L${w - cut} 0L${w} ${cut * 0.82}L${w - 0.3} ${h - 2 - a}Q${w - 0.2} ${h} ${w - 2.4 - a} ${h}L${2.4 + b} ${h - 0.3}Q0 ${h} 0.2 ${h - 2.6 - b}L0 ${cut * 0.82}Z`;
}
/** Where its eyelet is, from the top. */
export const eyelet = (w: number) => Math.min(w * 0.24, 34) * 0.55;

/** How many different ones there are of each. */
export const AGES = 3;

/** A tag, `age` 0 to 2 being which of a boxful it is. */
export function tagSheet(stock: TagStock, width: number, height: number, age: number): Sheet {
  const [w, h] = [Math.round(width), Math.round(height)];
  return drawSheet(`tag-${stock}-${w}-${h}-${age}`, w, h, (canvas) => {
    const random = seededFrom(`tag-${stock}-${age}`);
    const shape = pathOf(tagShape(w, h, random()));
    const colour = stock === 'manila' ? mix(C.manila, '#C9AC74', random() * 0.45) : mix(C.shortlist, '#E3C64F', random() * 0.4);
    canvas.save();
    canvas.translate(2.4, 3.4);
    // Only where it shows, round the card: the rest would be painted to be covered.
    canvas.clipRect(box(8, 38, w - 20, h - 50), ClipOp.Difference, false);
    canvas.drawPath(shape, blurred('#2A1A08', 0.5, 2.6));
    canvas.restore();
    canvas.save();
    canvas.translate(0.5, 0.9);
    canvas.drawPath(shape, paintOf(mix(colour, '#5A3F14', 0.55)));
    canvas.restore();
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    const card = stock === 'manila' ? C.manila : C.shortlist;
    // Blotches, grubbiness round the edge, and the light across it.
    underpaint(canvas, w, h, (small) => {
      small.drawRect(box(0, 0, w, h), paintOf(colour));
      grain(small, w, h, card, { freq: [0.03, 0.02], strength: 0.5, octaves: 3, seed: 5 + age * 7 });
      small.drawPath(shape, blurred('#5C3F10', 0.3, 2.4));
      small.drawRect(box(0, 0, w, h), paintOf(colour, 0.55));
      small.drawRect(box(0, 0, w, h), ramp([0, 0], [w, h], ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(70,40,0,0.14)'], [0, 0.45, 1]));
    });
    grain(canvas, w, h, card, { freq: [0.7, 0.5], strength: 0.11, seed: 11 });
    // Fibres in the card.
    const fibres = { dark: '', pale: '' };
    for (let fibre = 0; fibre < (w * h) / 170; fibre++) {
      const [x, y, turn, long] = [random() * w, random() * h, random() * Math.PI, 1 + random() * 3.4];
      fibres[random() < 0.6 ? 'dark' : 'pale'] += `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(turn) * long).toFixed(1)} ${(Math.sin(turn) * long).toFixed(1)}`;
    }
    canvas.drawPath(pathOf(fibres.dark), paintOf('#6B4A17', 0.1, 0.35));
    canvas.drawPath(pathOf(fibres.pale), paintOf('#FFF6D8', 0.1, 0.35));
    // A corner that has been bent.
    if (age % 3 === 1) canvas.drawPath(pathOf(`M${w} ${h - 15 - age}L${w - 13 - age} ${h}`), paintOf('#4E3710', 0.16, 0.6));
    if (age % 3 === 1) canvas.drawPath(pathOf(`M${w} ${h - 14 - age}L${w - 12 - age} ${h}`), paintOf('#FFF4D0', 0.23, 0.5));
    canvas.restore();
    canvas.drawPath(shape, paintOf('#FFF8E0', 0.4, 0.5));
    // The red fibre washer, stuck on not quite centrally, and the hole.
    const [x, y, r] = [w / 2 + (random() - 0.5) * 1.2, eyelet(w), Math.min(8.5, Math.max(5.2, w * 0.062))];
    canvas.drawCircle(x + 0.4, y + 0.7, r, paintOf('#4A2B08', 0.4));
    canvas.drawCircle(x, y, r, paintOf(stock === 'manila' ? '#A4462F' : '#8E2D25'));
    canvas.drawCircle(x, y, r - 0.6, paintOf('#F6C9A6', 0.35, 0.5));
    canvas.drawCircle(x, y, r * 0.47, paintOf('#3B2A12'));
    canvas.drawCircle(x + 0.3, y + 0.5, r * 0.36, paintOf('#B7A884'));
  }, { pad: 9, density: w > 200 ? 2 : 2.5, rank: 1, stand: { colour: stock === 'manila' ? '#C9B180' : '#D9C05F', shape: { w, h, parts: [{ d: tagShape(w, h, 0.5) }] } } });
}

/** Two strands of wool, one of each colour, from a hook to an eyelet `drop` below it, tied in a bow that has given up. */
export function stringSheet(look: Pick<Look, 'a' | 'b' | 'seed'>, drop: number, thick = 1.7): Sheet {
  const w = 22;
  return drawSheet(`string-${look.a}-${look.b}-${look.seed % 7}-${drop}-${thick}`, w, drop + 10, (canvas) => {
    const random = seededFrom(`string-${look.seed % 7}`);
    const wobble = () => (random() - 0.5) * 3;
    const yarn = (d: string, wool: string) => {
      const path = pathOf(d);
      canvas.save();
      canvas.translate(0.8, 1.1);
      canvas.drawPath(path, paintOf('#2A1A08', 0.35, thick));
      canvas.restore();
      canvas.drawPath(path, paintOf(mix(wool, '#120A06', 0.5), 1, thick));
      canvas.drawPath(path, paintOf(wool, 1, thick * 0.72));
      canvas.drawPath(path, paintOf(mix(wool, '#FFFFFF', 0.5), 0.5, thick * 0.22));
    };
    const c = w / 2;
    yarn(`M${c - 1.5} 0C${c - 4 + wobble()} ${drop * 0.4} ${c - 3} ${drop * 0.7} ${c - 0.4} ${drop}`, look.a);
    yarn(`M${c + 1.5} 0C${c + 4 + wobble()} ${drop * 0.35} ${c + 3} ${drop * 0.75} ${c + 0.6} ${drop}`, look.b);
    yarn(`M${c} ${drop * 0.62}C${c - 7} ${drop * 0.6 + wobble()} ${c - 8} ${drop * 0.9} ${c - 6 + wobble()} ${drop + 6}`, look.b);
    yarn(`M${c} ${drop * 0.62}C${c + 6} ${drop * 0.55 + wobble()} ${c + 8} ${drop * 0.85} ${c + 6.5 + wobble()} ${drop + 4}`, look.a);
    canvas.drawCircle(c, drop * 0.62, thick * 1.05, paintOf(mix(look.a, '#120A06', 0.35)));
    canvas.drawCircle(c - 0.3, drop * 0.62 - 0.4, thick * 0.6, paintOf(mix(look.a, '#FFFFFF', 0.2)));
  }, { pad: 4, density: 3, rank: 1 });
}

/** The strip of satin tape a date is woven on, hemmed at both ends. */
export function labelSheet(w: number, h: number): Sheet {
  return drawSheet(`label-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRect(box(0.6, 1.3, w, h), blurred('#120702', 0.6, 0.9));
    canvas.drawRect(box(0, 0, w, h), paintOf('#F4EEDC'));
    for (let y = 0.4; y < h; y += 0.9) canvas.drawLine(0, y, w, y, paintOf('#B9AB88', 0.3, 0.3));
    canvas.drawRect(box(0, 0, w, h), ramp([0, 0], [w, 0], ['rgba(90,60,10,0.24)', 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(90,60,10,0.28)'], [0, 0.2, 0.7, 1]));
    [1.7, w - 1.7].forEach((x) => {
      for (let y = 1.4; y < h - 0.6; y += 2) canvas.drawLine(x, y, x, y + 1, paintOf('#8E1B2D', 0.9, 0.55));
    });
  }, { pad: 3, density: 3, rank: 1, stand: { colour: '#F4EEDC' } });
}

function sheetOfPaper(canvas: SkCanvas, w: number, h: number, colour: string, seed: number) {
  canvas.save();
  canvas.translate(3, 6);
  canvas.drawRect(box(0, 0, w, h), blurred('#0C0502', 0.6, 7));
  canvas.restore();
  // The pages behind the cover.
  [2, 1].forEach((page) => canvas.drawRect(box(page * 0.9, page * 0.8, w, h), paintOf(mix(colour, '#7A6A4A', 0.2 + page * 0.14))));
  canvas.drawRect(box(0, 0, w, h), paintOf(colour));
  grain(canvas, w, h, colour, { freq: [0.012, 0.016], strength: 0.42, octaves: 3, seed });
  grain(canvas, w, h, colour, { freq: [0.8, 0.8], strength: 0.3, seed: 26 });
}

/** The cover of a programme: cheap paper, two staples, folded once to go in a coat pocket. */
export function programmeSheet(width: number, height: number): Sheet {
  const [w, h] = [Math.round(width), Math.round(height)];
  return drawSheet(`programme-${w}-${h}`, w, h, (canvas) => {
    sheetOfPaper(canvas, w, h, C.paper, 23);
    const fold = Math.round(h * 0.56);
    canvas.drawRect(box(0, fold - 5, w, 10), ramp([0, fold - 5], [0, fold + 5], ['rgba(60,40,10,0)', 'rgba(60,40,10,0.18)', 'rgba(255,255,255,0.32)', 'rgba(255,255,255,0)'], [0, 0.48, 0.54, 1]));
    canvas.drawRect(box(0, 0, 16, h), ramp([0, 0], [16, 0], ['rgba(60,40,10,0.30)', 'rgba(60,40,10,0.05)', 'rgba(60,40,10,0)'], [0, 0.4, 1]));
    [h * 0.24, h * 0.76].forEach((y) => {
      canvas.drawLine(2.9, y + 0.6, 2.9, y + 13.6, paintOf('#3B2A12', 0.5, 1.4));
      canvas.drawLine(2.2, y, 2.2, y + 13, paintOf('#A9ADAA', 1, 1.2));
      canvas.drawLine(1.9, y + 0.6, 1.9, y + 12, paintOf('#FFFFFF', 0.7, 0.4));
      canvas.drawCircle(3.4, y + 13, 1.7, paintOf('#9B4F1F', 0.24));
    });
    // Somebody's Bovril.
    canvas.drawCircle(w * 0.86, h * 0.9, 19, paintOf('#6A3A12', 0.13, 2.2));
    canvas.drawPath(pathOf(`M${w * 0.86 - 19} ${h * 0.9}a19 19 0 0 1 24 -18`), paintOf('#6A3A12', 0.2, 1.2));
  }, { pad: 16, density: 1.75, rank: 0, stand: { colour: C.paper } });
}

/** The band across it, in the two colours, the second a hair out of register. Cheap ink: it has not taken everywhere. */
export function bandSheet(width: number, height: number, { a, b }: Pick<Look, 'a' | 'b'>): Sheet {
  const [w, h] = [Math.round(width), Math.round(height)];
  return drawSheet(`band-${w}-${h}-${a}-${b}`, w, h, (canvas) => {
    canvas.drawRect(box(0, 0, w, h), paintOf(a, 0.94));
    canvas.drawRect(box(0.8, h + 2.5, w - 0.8, 3), paintOf(b, 0.92));
    canvas.drawRect(box(0.8, -5.5, w - 0.8, 3), paintOf(b, 0.92));
    // Each ink has a grain of its own, and none of it gets on the paper.
    ([[a, 0, h], [b, -5.5, 3], [b, h + 2.5, 3]] as const).forEach(([ink, top, deep]) => {
      canvas.save();
      canvas.clipRect(box(ink === b ? 0.8 : 0, top, ink === b ? w - 0.8 : w, deep), ClipOp.Intersect, true);
      canvas.translate(0, top);
      grain(canvas, w, deep, ink, { freq: [1.1, 1.1], strength: 0.42, seed: 41, blend: 'overlay' });
      canvas.restore();
    });
    canvas.drawRect(box(0, 0, 16, h), ramp([0, 0], [16, 0], ['rgba(20,10,0,0.34)', 'rgba(20,10,0,0)'], [0, 1]));
  }, { pad: 6, density: 2.5, rank: 0, stand: { colour: a } });
}

/** A typed sheet, pinned up at two corners: the table. */
export const noticeSheet = (width: number, height: number): Sheet => {
  const [w, h] = [Math.round(width), Math.round(height)];
  return drawSheet(`notice-${w}-${h}`, w, h, (canvas) => {
    sheetOfPaper(canvas, w, h, '#F6F0DF', 61);
    canvas.drawPath(pathOf(`M${w} ${h - 16}L${w - 18} ${h}H${w}Z`), paintOf('#B9A982', 0.9));
    canvas.drawPath(pathOf(`M${w} ${h - 16}L${w - 18} ${h}Q${w - 13} ${h - 9} ${w - 14} ${h - 13}Q${w - 8} ${h - 12} ${w} ${h - 16}Z`), ramp([w - 14, h - 13], [w - 6, h - 5], ['#FFFBEF', '#D8CBA8'], [0, 1]));
  }, { pad: 16, density: 2, rank: 1, stand: { colour: '#F6F0DF' } });
};

/** A woollen mitten with its cuff, held up from below. Drawn for the right hand; turn it over for the left. */
export const mittenSheet = (wool: string, size: number): Sheet =>
  drawSheet(`mitten-${wool}-${size}`, size, Math.round(size * 1.9), (canvas) => {
    const s = size / 40;
    canvas.scale(s, s);
    const hand = pathOf('M8 46C5 36 4 25 6 15C8 6 14 2 20 2C28 2 33 8 34 17C35 27 34 37 32 46Z');
    const thumb = pathOf('M7 33C1 31 -3 24 -1 18C1 14 6 15 8 20C10 25 10 30 9 34Z');
    const cuff = pathOf('M6 45Q20 49 34 45L36 76H5Z');
    const dark = mix(wool, '#120A06', 0.42);
    canvas.save();
    canvas.translate(2, 3);
    canvas.drawPath(hand, blurred('#0A0402', 0.55, 3));
    canvas.restore();
    [cuff, hand, thumb].forEach((part, at) => {
      canvas.drawPath(part, paintOf(dark, 1, 1.6));
      canvas.drawPath(part, paintOf(wool));
      canvas.save();
      canvas.clipPath(part, ClipOp.Intersect, true);
      if (at === 0) {
        for (let x = 5; x < 38; x += 4) {
          canvas.drawLine(x, 44, x, 78, paintOf(dark, 0.6, 1.5));
          canvas.drawLine(x + 1.8, 44, x + 1.8, 78, paintOf('#FFFFFF', 0.16, 1.1));
        }
      } else {
        // Rows of Vs, as large as mittens have.
        let knit = '';
        for (let y = -2; y < 50; y += 3.4) {
          for (let x = -4; x < 38; x += 4.4) knit += `M${x} ${y}L${x + 2.2} ${y + 2.6}L${x + 4.4} ${y}`;
        }
        canvas.drawPath(pathOf(knit), paintOf(dark, 0.5, 0.8));
      }
      canvas.drawRect(box(-6, 0, 48, 80), glow(12, 12, 46, ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(20,8,4,0.5)'], [0, 0.45, 1]));
      canvas.restore();
    });
  }, { pad: 8, density: 2.5, rank: 1, stand: { colour: wool, radius: 14 } });
