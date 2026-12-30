import { ClipOp, type SkCanvas } from '@shopify/react-native-skia';

import { C } from '../palette';
import { seededFrom } from '../seed';
import { at, ball, blob, drawSheet, grain, ink, inside, pathOf, rect, soft, wash, type Random, type Sheet } from './kit';

/** Jars, and the timer: what the list is sorted through with. */

type Kind = 'powder' | 'eggs' | 'bulbs' | 'slices' | 'grain' | 'balls' | 'leaves' | 'liquid' | 'sticks' | 'lumps';
interface Contents {
  kind: Kind;
  colours: [string, string, string];
}

const c = (kind: Kind, ...colours: [string, string, string]): Contents => ({ kind, colours });
const CONTENTS: [RegExp, Contents][] = [
  [/passata|puree|harissa|ketchup|tomato paste/, c('liquid', '#C9341C', '#E05A35', '#8E1C0C')],
  [/chocolate|cocoa/, c('lumps', '#4A2614', '#6B3B22', '#2A1208')],
  [/ice cream|custard|vanilla/, c('liquid', '#F4E2AC', '#FFF6D6', '#CDB36C')],
  [/red onion/, c('bulbs', '#9A3A62', '#D98AA8', '#54183A')],
  [/onion|shallot/, c('bulbs', '#D79A4C', '#F6D090', '#8A5118')],
  [/garlic/, c('bulbs', '#F0E6D2', '#FFFFFF', '#A78E86')],
  [/lemon/, c('slices', '#F2CC38', '#FFF3B0', '#B98C10')],
  [/lime/, c('slices', '#8DB945', '#E2F0B4', '#4B6E1C')],
  [/orange/, c('slices', '#EA8A2C', '#FFD9A0', '#9A4A0C')],
  [/tomato|cherry|chilli|red pepper|raspberr|strawberr|rhubarb|cabbage|radish/, c('balls', '#C9301F', '#EE6B4B', '#7E150C')],
  [/soy|fish sauce|teriyaki|vinegar|cider/, c('liquid', '#4A2412', '#7A4322', '#241008')],
  [/honey|syrup|mirin|oil|toffee/, c('liquid', '#E0A126', '#FAD36A', '#9A6410')],
  [/white wine|stock|broth/, c('liquid', '#D9B85A', '#F1DC98', '#9A7A2A')],
  [/red wine|beetroot/, c('liquid', '#6B1226', '#9A2A42', '#380610')],
  [/milk|cream|yog|creme|coconut/, c('liquid', '#FBF6E6', '#FFFFFF', '#D8CFB4')],
  [/butter|cheese|cheddar|parmesan|gruyere|feta|mozzarella|halloumi|miso|tofu/, c('lumps', '#F1D98E', '#FFF2C4', '#BC9A48')],
  [/coriander|parsley|basil|thyme|rosemary|dill|chive|mint|bay|leaf|sage|spinach|kale|leek|broccoli|celery|pesto|curry paste/, c('leaves', '#4F8638', '#86B45A', '#284F1C')],
  [/pea|green bean|avocado|courgette|cucumber/, c('balls', '#7DA83E', '#B6D272', '#44661C')],
  [/sweetcorn|corn|mango|pineapple/, c('balls', '#F0C62E', '#FFE88A', '#B08410')],
  [/carrot|squash|apricot|sweet potato/, c('balls', '#E0812A', '#F7B269', '#93460C')],
  [/aubergine|olive|blackberr|blueberr|date|raisin|prune|plum|fig/, c('balls', '#4C2338', '#80506C', '#240C18')],
  [/egg/, c('eggs', '#DDAE80', '#F4D6B4', '#9A6838')],
  [/potato|apple|ginger|mushroom|porcini|pear|banana|butternut/, c('balls', '#C99E66', '#EACB9A', '#7E5526')],
  [/chickpea|hazelnut|almond|walnut|cashew|pistachio|nut/, c('balls', '#D9B06C', '#F3D9A6', '#8E6428')],
  [/bean|lentil/, c('balls', '#4A2620', '#7E4C40', '#200C08')],
  [/spaghetti|pappardelle|pasta|noodle|cinnamon|tortilla/, c('sticks', '#E9CB84', '#FBEBBD', '#AC8232')],
  [/cumin|seed(?!less)/, c('grain', '#A8793E', '#DDB67A', '#5E3C14')],
  [/turmeric|saffron/, c('powder', '#E0981C', '#F6C458', '#935604')],
  [/paprika|cumin|masala|turmeric|powder|ground|hanout|flakes|cayenne|saffron/, c('powder', '#BC5422', '#E08A4C', '#6E2408')],
  [/chicken|turkey|pork|bacon|sausage|ham|squid|cod|haddock|crab/, c('lumps', '#F0D3B4', '#FFF0DE', '#B98C64')],
  [/lamb|beef|mince|duck|steak/, c('lumps', '#A33A32', '#D07A6C', '#5C120E')],
  [/salmon|prawn|trout/, c('lumps', '#EC8A66', '#FBC0A2', '#A8482A')],
  [/peppercorn|poppy|seed/, c('grain', '#5A4632', '#A48A66', '#2A1C10')],
  [/brown sugar|demerara|oat|bread|biscuit|crumb/, c('grain', '#C99B5C', '#EBCB98', '#865822')],
  [/cornflour|flour|soda|icing/, c('powder', '#F7F1E2', '#FFFFFF', '#D3C7A8')],
  [/sugar|salt/, c('powder', '#F9F6EE', '#FFFFFF', '#D6D2C4')],
  [/couscous/, c('grain', '#EBD091', '#FFF0C4', '#AC8436')],
  [/rice/, c('grain', '#F1E9D2', '#FFFFFF', '#C2B48C')],
];
const OTHERS: Contents[] = [
  c('grain', '#C08A4A', '#E8C08A', '#7A4E1E'), c('balls', '#8E6A44', '#C9A67C', '#4C321A'), c('leaves', '#6B8A4A', '#A3BC7E', '#3A4F24'), c('lumps', '#D9BE92', '#F6E6C8', '#96764A'),
];

const contentsOf = (key: string): Contents => CONTENTS.find(([about]) => about.test(key))?.[1] ?? OTHERS[Math.floor(seededFrom(key)() * OTHERS.length)];

function drawContents(canvas: SkCanvas, { kind, colours: [mid, light, dark] }: Contents, x: number, y: number, w: number, h: number, random: Random) {
  // What is in a jar never lies quite level, unless it can be poured.
  const lie = kind === 'liquid' ? 0 : (random() - 0.5) * h * 0.1;
  canvas.drawPath(pathOf(`M${x} ${y + lie}Q${x + w * 0.45} ${y - Math.abs(lie) * 1.3 - (kind === 'liquid' ? 0 : 1.6)} ${x + w} ${y - lie}V${y + h}H${x}Z`), wash(x, 0, x + w, 0, [dark, mid, mid, dark], [0, 0.22, 0.72, 1]));
  canvas.save();
  canvas.clipRect(rect(x, y - Math.abs(lie) * 0.4 - (kind === 'liquid' ? 0 : 0.8), w, h + 4), ClipOp.Intersect, true);
  if (kind === 'liquid') {
    canvas.drawOval({ x, y: y - 2.2, width: w, height: 4.4 }, ink(light, 0.95));
    canvas.drawOval({ x: x + 1, y: y - 1.5, width: w - 2, height: 3 }, ink(mid));
  } else if (kind === 'powder') {
    // Soft, and heaped where the spoon last went in.
    canvas.drawPath(pathOf(`M${x + w * 0.5} ${y - 2}Q${x + w * 0.66} ${y + h * 0.07} ${x + w} ${y + 1}V${y - 4}H${x + w * 0.5}Z`), ink(dark, 0.45));
    grain(canvas, 'fine', x, y - 4, w, h + 6, 0.5, { seed: Math.floor(random() * 90) });
    grain(canvas, 'cloud', x, y - 4, w, h + 6, 0.4, { seed: Math.floor(random() * 90) });
  } else if (kind === 'grain') {
    for (let i = 0; i < w * 6; i++) {
      const [gx, gy, turn] = [x + random() * w, y + random() * h * 0.92, random() * Math.PI];
      const [dx, dy] = [Math.cos(turn) * w * 0.02, Math.sin(turn) * w * 0.02];
      canvas.drawLine(gx - dx + 0.3, gy - dy + 0.5, gx + dx + 0.3, gy + dy + 0.5, ink(dark, 0.75, w * 0.024));
      canvas.drawLine(gx - dx, gy - dy, gx + dx, gy + dy, ink(random() > 0.4 ? light : mid, 1, w * 0.02));
    }
  } else if (kind === 'eggs' || kind === 'bulbs' || kind === 'slices') {
    const s = w * (kind === 'eggs' ? 0.17 : 0.155);
    for (let row = 5; row >= 0; row--) {
      for (let col = -1; col < 4; col++) {
        const [bx, by] = [x + (col + (row % 2 ? 0.5 : 0) + 0.35) * s * 1.95 + (random() - 0.5) * 2, y + row * s * 1.5 + s * 0.6 + (random() - 0.5) * 2];
        canvas.save();
        canvas.translate(bx, by);
        canvas.rotate((random() - 0.5) * (kind === 'slices' ? 300 : 80), 0, 0);
        const shape = kind === 'eggs'
          ? pathOf(`M0 ${-s * 1.25}C${s * 0.8} ${-s * 1.2} ${s * 1.1} ${s} 0 ${s}C${-s * 1.1} ${s} ${-s * 0.8} ${-s * 1.2} 0 ${-s * 1.25}Z`)
          : kind === 'bulbs'
            ? pathOf(`M0 ${-s * 1.35}Q${s * 0.12} ${-s * 0.8} ${s * 0.75} ${-s * 0.5}Q${s * 1.35} ${s * 0.4} ${s * 0.3} ${s * 0.95}Q0 ${s * 1.1} ${-s * 0.3} ${s * 0.95}Q${-s * 1.35} ${s * 0.4} ${-s * 0.75} ${-s * 0.5}Q${-s * 0.12} ${-s * 0.8} 0 ${-s * 1.35}Z`)
            : blob(0, 0, s, random, 0.03, 12);
        canvas.save();
        canvas.translate(0.6, 1.2);
        canvas.drawPath(shape, soft(dark, 0.9, 0.7));
        canvas.restore();
        canvas.drawPath(shape, ball(0, 0, s, [light, mid, dark], [0, 0.55, 1]));
        if (kind === 'bulbs') {
          for (const bend of [-0.62, -0.22, 0.22, 0.62]) canvas.drawPath(pathOf(`M0 ${-s}Q${s * bend * 1.9} 0 ${s * bend * 0.4} ${s * 0.95}`), ink(dark, 0.5, 0.6));
        }
        if (kind === 'slices') {
          // Cut across: pith, then the segments.
          canvas.drawCircle(0, 0, s * 0.8, ink('#FFFBE8', 0.95));
          for (let i = 0; i < 8; i++) {
            const [[x1, y1], [x2, y2]] = [at(i * 45 + 5, s * 0.72), at(i * 45 + 40, s * 0.72)];
            canvas.drawPath(pathOf(`M${x1 * 0.14} ${y1 * 0.14}L${x1} ${y1}L${x2} ${y2}Z`), ink(mid, 0.9));
          }
        }
        canvas.restore();
      }
    }
  } else if (kind === 'sticks') {
    for (let i = 0; i < 17; i++) {
      const sx = x + (w * (i + 0.5)) / 17;
      canvas.drawLine(sx, y - 6 + random() * 6, sx + (random() - 0.5) * 5, y + h, ink(dark, 0.8, 2.4));
      canvas.drawLine(sx - 0.3, y - 6 + random() * 6, sx + (random() - 0.5) * 5, y + h, ink(random() > 0.5 ? light : mid, 1, 1.6));
    }
  } else {
    const size = kind === 'balls' ? w * (0.075 + random() * 0.03) : w * 0.12;
    const step = size * 1.62;
    for (let row = 0; row * step < h + step; row++) {
      for (let col = -1; col * step < w + step; col++) {
        const [bx, by] = [x + col * step + (row % 2 ? step / 2 : 0) + (random() - 0.5) * size * 0.6, y + row * step + size * 0.5 + (random() - 0.5) * size * 0.5];
        const s = size * (0.86 + random() * 0.3);
        if (kind === 'leaves') {
          canvas.save();
          canvas.translate(bx, by);
          canvas.rotate(random() * 360, 0, 0);
          canvas.drawPath(pathOf(`M0 ${-s * 1.3}Q${s * 1.1} 0 0 ${s * 1.3}Q${-s * 1.1} 0 0 ${-s * 1.3}Z`), wash(-s, -s, s, s, [light, mid, dark]));
          canvas.drawLine(0, -s, 0, s, ink(light, 0.7, 0.5));
          canvas.restore();
        } else {
          canvas.drawPath(blob(bx + 0.5, by + 0.9, s, random, 0.1, 8), ink(dark, 0.8));
          canvas.drawPath(blob(bx, by, s, random, kind === 'lumps' ? 0.24 : 0.06, kind === 'lumps' ? 6 : 9), ball(bx, by, s, [light, mid, dark], [0, 0.5, 1]));
        }
      }
    }
  }
  canvas.restore();
}

/** A clip-top jar with something in it. The paper label is left blank to be written on. */
export function jarSheet(key: string, w: number, h: number, open: boolean): Sheet {
  return drawSheet(`jar-${key}-${w}-${h}-${open}`, w, h, (canvas) => {
    const random = seededFrom(`jar ${key}`);
    const lid = h * 0.17;
    const neck = w * 0.1;
    const top = lid + h * 0.035;
    const corner = w * 0.14;
    // Shoulders, straight sides, a thick foot.
    const glass = pathOf(
      `M${neck} ${top}V${top + h * 0.02}Q${neck} ${top + h * 0.06} ${1 + corner * 0.25} ${top + h * 0.115}Q1 ${top + h * 0.14} 1 ${top + h * 0.2}V${h - corner}Q1 ${h} ${corner} ${h}H${w - corner}Q${w - 1} ${h} ${w - 1} ${h - corner}V${top + h * 0.2}Q${w - 1} ${top + h * 0.14} ${w - 1 - corner * 0.25} ${top + h * 0.115}Q${w - neck} ${top + h * 0.06} ${w - neck} ${top + h * 0.02}V${top}Z`,
    );
    canvas.drawOval({ x: 0, y: h - 4, width: w + 5, height: 8 }, soft('#22170A', 0.55, 2.6));
    canvas.drawPath(glass, ink('#EAF2EC', 0.72));
    inside(canvas, glass, () => {
      drawContents(canvas, contentsOf(key), 3, top + h * (0.15 + random() * 0.09), w - 6, h, random);
      canvas.drawPath(glass, wash(0, 0, w, 0, ['rgba(30,50,40,0.5)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(20,34,28,0.42)'], [0, 0.13, 0.5, 1]));
      canvas.drawRect(rect(0, h - 3.4, w, 1.3), ink('#FFFFFF', 0.4));
      canvas.drawPath(pathOf(`M${w * 0.13} ${top + h * 0.2}Q${w * 0.115} ${h * 0.6} ${w * 0.13} ${h * 0.9}`), soft('#FFFFFF', 0.85, 0.8, w * 0.045));
      canvas.drawPath(pathOf(`M${w * 0.9} ${top + h * 0.24}V${h * 0.86}`), soft('#FFFFFF', 0.4, 0.8, w * 0.025));
    });
    canvas.drawPath(glass, ink('#5C7267', 0.7, 0.9));
    // The rubber, the lid, and the wire that holds it down. Open, it stands behind on its hinge.
    canvas.drawPath(pathOf(`M${neck - 2} ${top - 1.4}H${w - neck + 2}`), ink('#8E3A12', 1, 3.6));
    canvas.drawPath(pathOf(`M${neck - 2} ${top - 1.9}H${w - neck + 2}`), ink('#E0672C', 1, 2.4));
    if (open) {
      canvas.save();
      canvas.rotate(-24, neck, top);
      canvas.translate(-1, -h * 0.045);
    }
    const cap = pathOf(`M${neck - 1.4} ${top - 3.4}V${top - lid * 0.62}Q${neck} ${top - lid * 1.06} ${w * 0.32} ${top - lid * 1.12}H${w * 0.68}Q${w - neck} ${top - lid * 1.06} ${w - neck + 1.4} ${top - lid * 0.62}V${top - 3.4}Z`);
    canvas.drawPath(cap, wash(0, 0, w, 0, ['#8FA79B', '#F4FAF6', '#C5D5CC', '#7D9488'], [0, 0.24, 0.66, 1]));
    canvas.drawPath(cap, ink('#5C7267', 0.75, 0.9));
    canvas.drawPath(pathOf(`M${w * 0.24} ${top - lid * 0.86}H${w * 0.6}`), ink('#FFFFFF', 0.95, 1.5));
    if (open) canvas.restore();
    const wire = (paint: ReturnType<typeof ink>) => {
      canvas.drawPath(pathOf(`M${neck - 2.4} ${top + 5}V${top - lid * 0.32}`), paint);
      canvas.drawPath(pathOf(`M${w - neck + 2.4} ${top - lid * 0.32}V${top + 5}Q${w - neck + 2} ${top + 11} ${w - neck - 4} ${top + 10}`), paint);
    };
    wire(ink('#4B5358', 1, 1.9));
    wire(ink('#E6EAEC', 1, 0.8));
    // The label, stuck on by hand.
    canvas.save();
    canvas.rotate((random() - 0.5) * 3.4, w / 2, h * 0.66);
    const [lx, ly, lw, lh] = [w * 0.06, h * 0.45, w * 0.88, h * 0.4];
    const paper = pathOf(`M${lx} ${ly + 0.6}L${lx + lw} ${ly}L${lx + lw + 0.3} ${ly + lh}L${lx + 0.3} ${ly + lh - 0.4}Z`);
    canvas.save();
    canvas.translate(0.4, 1.1);
    canvas.drawPath(paper, soft('#1E1208', 0.55, 0.9));
    canvas.restore();
    canvas.drawPath(paper, ink(open ? C.tape : '#FCF7E6'));
    inside(canvas, paper, () => grain(canvas, 'fine', lx, ly, lw, lh, 0.4, { seed: 6 }));
    canvas.drawRect(rect(lx + 2, ly + 2, lw - 4, lh - 4), ink(open ? '#7A5A00' : C.cobalt, 0.7, 0.7));
    canvas.restore();
  }, { pad: Math.ceil(h * 0.1), density: 3, stand: { colour: '#D9E2D8', radius: w * 0.14 } });
}

/** A wind-up timer's face. The figures are written over it. */
export const timerSheet = (size: number): Sheet =>
  drawSheet(`timer-${size}`, size, size, (canvas) => {
    const m = size / 2;
    canvas.drawCircle(m + 1.5, m + 4, m, soft('#2A1A08', 0.55, 3.2));
    // A chrome rim, spun, over a cream face.
    canvas.drawCircle(m, m, m, wash(0, 0, size, size, ['#FFFFFF', '#9BA2A7', '#4F565B', '#DDE1E3']));
    canvas.drawCircle(m, m, m * 0.93, wash(0, 0, size, size, ['#5A6166', '#F4F6F7', '#8C9398']));
    canvas.drawCircle(m, m, m * 0.89, ball(m, m, m, ['#FFFEF6', '#FAF4E2', '#E3D9BC'], [0, 0.6, 1]));
    for (let i = 0; i <= 48; i++) {
      const long = i % 16 === 0;
      const [[x0, y0], [x1, y1]] = [at(-210 + i * 5, m * (long ? 0.72 : 0.79)), at(-210 + i * 5, m * 0.84)];
      canvas.drawLine(m + x0, m + y0, m + x1, m + y1, ink(long ? C.red : '#2B1D11', long ? 1 : 0.75, long ? size * 0.018 : size * 0.007));
    }
    canvas.drawPath(pathOf(`M${m * 0.3} ${m * 0.7}Q${m * 0.46} ${m * 0.28} ${m * 0.9} ${m * 0.2}`), soft('#FFFFFF', 0.95, size * 0.008, size * 0.02));
  }, { pad: 8, density: 3, stand: { colour: '#FAF4E2', radius: size / 2 } });

/** What you wind, pointing up. */
export const pointerSheet = (size: number): Sheet =>
  drawSheet(`timer-knob-${size}`, size, size, (canvas) => {
    const m = size / 2;
    canvas.drawCircle(m + 1, m + 2.6, m * 0.72, soft('#2A1A08', 0.6, 2.2));
    canvas.drawPath(pathOf(`M${m} 0L${m + size * 0.09} ${m * 0.5}H${m - size * 0.09}Z`), wash(0, 0, size, 0, ['#E0483E', C.red, '#6E0E12']));
    canvas.drawCircle(m, m, m * 0.72, ball(m, m, m * 0.72, ['#F0604E', C.red, '#6E0E12'], [0, 0.5, 1]));
    const bar = pathOf(`M${m - size * 0.085} ${m * 0.38}Q${m} ${m * 0.24} ${m + size * 0.085} ${m * 0.38}L${m + size * 0.07} ${m * 1.62}Q${m} ${m * 1.72} ${m - size * 0.07} ${m * 1.62}Z`);
    canvas.save();
    canvas.translate(1, 1.8);
    canvas.drawPath(bar, soft('#2A0204', 0.7, 1.2));
    canvas.restore();
    canvas.drawPath(bar, wash(m - size * 0.09, 0, m + size * 0.09, 0, ['#FF8A78', '#D0342E', '#8A141A']));
    canvas.drawLine(m, m * 0.42, m, m * 0.8, ink('#FFF6E0', 1, size * 0.03));
  }, { pad: 5, density: 3 });

/** The back of the cupboard: tongue and groove, painted more than once. */
export const backSheet = (w: number, h: number): Sheet =>
  drawSheet(`larder-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRect(rect(0, 0, w, h), ink('#AEBFB2'));
    grain(canvas, 'stave', 0, 0, w, h, 0.4, { seed: 26, long: 3 });
    const each = w / Math.round(w / 46);
    for (let x = each; x < w - 4; x += each) {
      canvas.drawLine(x, 0, x, h, ink('#5F7466', 0.75, 1.4));
      canvas.drawLine(x + 1.4, 0, x + 1.4, h, ink('#E4EDE4', 0.7, 0.9));
    }
    canvas.drawRect(rect(0, 0, w, h), wash(0, 0, 0, h * 0.3, ['rgba(30,44,34,0.5)', 'rgba(30,44,34,0)']));
    canvas.drawRect(rect(0, 0, 10, h), wash(0, 0, 10, 0, ['rgba(30,44,34,0.45)', 'rgba(30,44,34,0)']));
    canvas.drawRect(rect(0, 0, w, 6), wash(0, 0, 0, 6, ['#DCE6DB', '#8CA092']));
  }, { opaque: true, density: 1.5, rank: 0, stand: { colour: '#AEBFB2' } });
