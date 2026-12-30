import { BlendMode, ClipOp, Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import { colour } from './palette';
import { blurred, drawSheet, noisePaint, paintOf, randomFrom, strokeWith, svg, type Sheet } from './sheet';

/** The board itself, its frame, and the things on the ledge. Light from the top left. */

const between = (canvas: SkCanvas, w: number, h: number, stops: string[], along: 'x' | 'y' | 'both' = 'y') => {
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: along === 'y' ? 0 : w, y: along === 'x' ? 0 : h },
      stops.map((stop) => Skia.Color(stop)),
      null,
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
};

/**
 * A stretch of slate that has been written on and wiped for years. Laid end to
 * end with every other copy turned upside down, so the joins always meet.
 */
export function slateSheet(w: number, h: number): Sheet {
  return drawSheet(
    'slate',
    w,
    h,
    (canvas) => {
      const area = Skia.XYWHRect(0, 0, w, h);
      canvas.drawRect(area, paintOf(colour.slate));
      canvas.drawRect(area, noisePaint(canvas, '#5E7A6E', { fx: 0.006, fy: 0.011, octaves: 3, seed: 8, gain: 1.7, floor: 0.4 }));
      canvas.drawRect(area, noisePaint(canvas, '#0E1613', { fx: 0.01, fy: 0.008, octaves: 2, seed: 31, gain: 1.6, floor: 0.5 }));

      const random = randomFrom(17);
      // Wide arcs of the eraser, dusty at their edges.
      for (let arc = 0; arc < 9; arc++) {
        const x = random() * w;
        const y = random() * h;
        const reach = 70 + random() * 130;
        const lean = (random() - 0.5) * 90;
        const path = svg(`M${x - reach} ${y + lean} Q${x} ${y - 50 - random() * 50} ${x + reach} ${y - lean * 0.4}`);
        const streaks = noisePaint(canvas, colour.white, { fx: 0.016, fy: 0.1, octaves: 4, seed: arc + 3, gain: 0.42, floor: 0.44 });
        canvas.drawPath(path, blurred(strokeWith(streaks, 26 + random() * 26), 5));
      }
      // Yesterday's dishes, rubbed out but not gone: loops of handwriting.
      for (let line = 0; line < 6; line++) {
        let x = w * (0.04 + random() * 0.4);
        const y = h * ((line + 0.3 + random() * 0.4) / 6);
        let d = `M${x} ${y}`;
        for (let letter = 0; letter < 9 + random() * 9; letter++) {
          const tall = random() > 0.68 ? 17 : 8;
          d += ` q${4 + random() * 3} ${-tall} ${5 + random() * 3} ${-tall * 0.2} q${1 + random() * 2} ${tall * 0.7} ${4 + random() * 3} ${tall * 0.2}`;
          x += 14;
          if (x > w * 0.9) break;
        }
        canvas.drawPath(svg(d), blurred(paintOf(colour.white, 0.075, 3.4), 1.6));
      }
      // The tooth of the stone, and chalk caught in it.
      canvas.drawRect(area, noisePaint(canvas, '#0B120F', { fx: 0.75, octaves: 2, seed: 5, gain: 1.5, floor: 0.52 }));
      canvas.drawRect(area, noisePaint(canvas, '#CFE0D7', { fx: 0.85, octaves: 2, seed: 19, gain: 1.1, floor: 0.56 }));
      for (let scratch = 0; scratch < 16; scratch++) {
        const [x, y] = [random() * w, random() * h];
        const length = 10 + random() * 46;
        canvas.drawLine(x, y, x + length, y + (random() - 0.5) * length * 0.7, paintOf('#DCE8E1', 0.05 + random() * 0.07, 0.6));
      }
    },
    { density: 1.5, opaque: true, rank: 2, stand: { colour: '#30403A' } },
  );
}

/**
 * The pits of the slate where chalk does not take: laid over the writing it
 * breaks up real text the way stone breaks up a chalk line.
 */
export function pitsSheet(w: number, h: number): Sheet {
  return drawSheet(
    'pits',
    w,
    h,
    (canvas) => {
      const area = Skia.XYWHRect(0, 0, w, h);
      canvas.drawRect(area, noisePaint(canvas, colour.slate, { fx: 0.6, fy: 0.5, octaves: 2, seed: 14, gain: 3.1, floor: 0.565 }));
      canvas.drawRect(area, noisePaint(canvas, colour.slate, { fx: 0.09, fy: 0.22, octaves: 2, seed: 3, gain: 1.2, floor: 0.57 }));
    },
    { density: 2, rank: 2 },
  );
}

/** Oak with the grain running across (`x`) or down (`y`). */
function oak(canvas: SkCanvas, w: number, h: number, grain: 'x' | 'y', seed: number, light = 1, once = false) {
  const area = Skia.XYWHRect(0, 0, w, h);
  canvas.drawRect(area, paintOf(colour.oak));
  const run = (along: number, across: number) => (grain === 'x' ? { fx: along, fy: across } : { fx: across, fy: along });
  canvas.drawRect(area, noisePaint(canvas, colour.oakLight, { ...run(0.004, 0.06), octaves: 3, seed, gain: 2.6 * light, floor: 0.45, once }));
  canvas.drawRect(area, noisePaint(canvas, colour.oakDark, { ...run(0.006, 0.17), octaves: 4, seed: seed + 3, gain: 3.4, floor: 0.49, once }));
  canvas.drawRect(area, noisePaint(canvas, '#1E1007', { ...run(0.02, 0.8), octaves: 2, seed: seed + 6, gain: 2.4, floor: 0.55, once }));
  // Open pores.
  const random = randomFrom(seed + 50);
  for (let pore = 0; pore < (w * h) / 260; pore++) {
    const [x, y] = [random() * w, random() * h];
    const length = 3 + random() * 11;
    const paint = paintOf('#1E1007', 0.12 + random() * 0.2, 0.6);
    if (grain === 'x') canvas.drawLine(x, y, x + length, y, paint);
    else canvas.drawLine(x, y, x, y + length, paint);
  }
}

const edge = (canvas: SkCanvas, x1: number, y1: number, x2: number, y2: number, hex: string, alpha: number, width: number) =>
  canvas.drawLine(x1, y1, x2, y2, paintOf(hex, alpha, width));

/** Top of the frame, mitred into the uprights at both corners. */
export function railSheet(w: number, h: number, side: number): Sheet {
  return drawSheet(
    `rail-${side}`,
    w,
    h,
    (canvas) => {
      oak(canvas, w, h, 'x', 4);
      canvas.save();
      canvas.clipPath(
        svg(`M0 ${h - side} L${side} ${h} L0 ${h} Z M${w} ${h - side} L${w - side} ${h} L${w} ${h} Z`),
        ClipOp.Intersect,
        true,
      );
      oak(canvas, w, h, 'y', 9);
      canvas.restore();
      for (const [from, to] of [[0, side], [w, w - side]]) {
        edge(canvas, from, h - side, to, h, '#120903', 0.75, 1.3);
        edge(canvas, from, h - side + 1.6, to, h + 1.6, '#C9966A', 0.3, 0.8);
      }
      // A bead run along the inner edge.
      edge(canvas, side, h - 7, w - side, h - 7, '#1A0D05', 0.55, 1.6);
      edge(canvas, side, h - 5.4, w - side, h - 5.4, '#D6A878', 0.34, 1);
      edge(canvas, side, h - 0.7, w - side, h - 0.7, '#120903', 0.9, 1.6);
      const shade = Skia.Paint();
      shade.setShader(
        Skia.Shader.MakeLinearGradient(
          { x: 0, y: 0 }, { x: 0, y: h },
          [Skia.Color('rgba(255,214,160,0.13)'), Skia.Color('rgba(0,0,0,0)'), Skia.Color('rgba(0,0,0,0.26)')],
          null, TileMode.Clamp,
        ),
      );
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), shade);
    },
    { opaque: true, stand: { colour: '#603E20' } },
  );
}

export function stileSheet(w: number, h: number, right: boolean): Sheet {
  return drawSheet(
    `stile-${right}`,
    w,
    h,
    (canvas) => {
      oak(canvas, w, h, 'y', right ? 13 : 9, right ? 0.8 : 1.1);
      const inner = right ? 0.7 : w - 0.7;
      const inwards = right ? 1 : -1;
      edge(canvas, inner, 0, inner, h, '#120903', 0.9, 1.6);
      edge(canvas, inner + 4 * inwards, 0, inner + 4 * inwards, h, '#D6A878', right ? 0.38 : 0.2, 1);
      edge(canvas, inner + 5.6 * inwards, 0, inner + 5.6 * inwards, h, '#1A0D05', 0.5, 1.5);
    },
    { opaque: true, stand: { colour: '#614020' } },
  );
}

/** The ledge: a shelf seen a little from above, white with fallen chalk, and its lip. */
export function ledgeSheet(w: number, shelf: number, h: number): Sheet {
  return drawSheet(
    `ledge-${shelf}`,
    w,
    h,
    (canvas) => {
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(0, 0, w, shelf), ClipOp.Intersect, true);
      oak(canvas, w, shelf, 'x', 21, 1.7);
      between(canvas, w, shelf, ['rgba(0,0,0,0.5)', 'rgba(255,206,150,0.08)', 'rgba(255,214,165,0.26)']);
      const dust = noisePaint(canvas, colour.white, { fx: 0.02, fy: 0.09, octaves: 4, seed: 6, gain: 2, floor: 0.5 });
      canvas.drawRect(Skia.XYWHRect(0, 0, w, shelf), dust);
      const random = randomFrom(71);
      for (let speck = 0; speck < w / 4; speck++) {
        canvas.drawCircle(random() * w, 3 + random() * (shelf - 4), 0.3 + random() * 0.7, paintOf(colour.white, 0.25 + random() * 0.4));
      }
      canvas.restore();
      canvas.save();
      canvas.translate(0, shelf);
      const lip = h - shelf;
      canvas.clipRect(Skia.XYWHRect(0, 0, w, lip), ClipOp.Intersect, true);
      oak(canvas, w, lip, 'x', 27);
      between(canvas, w, lip, ['rgba(255,210,160,0.12)', 'rgba(0,0,0,0.06)', 'rgba(0,0,0,0.4)']);
      edge(canvas, 0, 0.8, w, 0.8, '#E3BB8E', 0.62, 1.8);
      edge(canvas, 0, 3.4, w, 3.4, '#1A0D05', 0.45, 2.4);
      canvas.restore();
    },
    { opaque: true, stand: { colour: '#5A3A1F', shape: { w, h, parts: [{ d: `M0 0H${w}V${shelf}H0Z`, colour: '#86674A' }, { d: `M0 ${shelf}H${w}V${h}H0Z` }] } } },
  );
}

/** A long felt eraser with a wooden back, white from use. */
export function eraserSheet(): Sheet {
  const [w, h] = [66, 24];
  return drawSheet(
    'eraser',
    w,
    h,
    (canvas) => {
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(2, h - 5, w + 1, 7), 3, 3), blurred(paintOf('#000000', 0.5), 2.5));
      const felt = Skia.RRectXY(Skia.XYWHRect(1, 9, w - 2, h - 9), 2.5, 2.5);
      canvas.save();
      canvas.clipRRect(felt, ClipOp.Intersect, true);
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paintOf('#4B5352'));
      for (let layer = 0; layer < 5; layer++) edge(canvas, 0, 11 + layer * 3, w, 11 + layer * 3, '#1D2322', 0.45, 0.9);
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), noisePaint(canvas, colour.white, { fx: 0.12, fy: 0.3, octaves: 3, seed: 2, gain: 2.6, floor: 0.42, once: true }));
      edge(canvas, 0, h - 1, w, h - 1, colour.white, 0.6, 2.4);
      canvas.restore();
      canvas.save();
      canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, 11), 4, 4), ClipOp.Intersect, true);
      oak(canvas, w, 11, 'x', 40, 2.2, true);
      edge(canvas, 3, 1, w - 3, 1, '#F0CFA4', 0.6, 1.4);
      edge(canvas, 0, 10.4, w, 10.4, '#120903', 0.7, 1.2);
      canvas.restore();
    },
    { pad: 5, stand: { colour: '#818480', shape: { w, h, parts: [{ d: `M1 9H${w - 1}V${h}H1Z` }, { d: `M3 0H${w - 3}L${w} 4V11H0V4Z`, colour: '#79502C' }] } } },
  );
}

/** A stub of chalk, worn flat at one end. */
export function stubSheet(hex: string, length: number): Sheet {
  const h = 8.5;
  const outline = `M2 0.5 L${length - 4} 0.5 Q${length} 2 ${length - 0.5} ${h * 0.55} L${length - 5} ${h - 0.5} L2 ${h - 0.5} Q0 ${h / 2} 2 0.5 Z`;
  return drawSheet(
    `stub-${hex}`,
    length,
    h,
    (canvas) => {
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(1, 4, length + 1, h - 1), 3, 3), blurred(paintOf('#000000', 0.5), 1.8));
      canvas.save();
      canvas.clipPath(svg(outline), ClipOp.Intersect, true);
      canvas.drawRect(Skia.XYWHRect(0, 0, length, h), paintOf(hex));
      between(canvas, length, h, ['rgba(255,255,255,0.5)', 'rgba(255,255,255,0)', 'rgba(40,20,20,0.42)']);
      canvas.drawRect(Skia.XYWHRect(0, 0, length, h), noisePaint(canvas, '#6B5A50', { fx: 0.4, seed: 4, gain: 1, floor: 0.52, once: true }));
      canvas.drawOval(Skia.XYWHRect(-0.4, 0.8, 3.4, h - 1.6), paintOf('#FFFFFF', 0.45));
      canvas.restore();
    },
    { pad: 4, density: 3, stand: { colour: hex, shape: { w: length, h, parts: [{ d: outline }] } } },
  );
}

export const BELL = { w: 66, h: 50 };

const radial = (x: number, y: number, r: number, stops: string[], positions: number[]) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    Skia.Shader.MakeRadialGradient({ x, y }, r, stops.map((stop) => Skia.Color(stop)), positions, TileMode.Clamp),
  );
  return paint;
};

/** The button on top of the bell. It goes down when it is struck. */
export function plungerSheet(): Sheet {
  return drawSheet(
    'plunger',
    16,
    15,
    (canvas) => {
      canvas.drawRect(Skia.XYWHRect(6, 6, 4, 9), paintOf('#8A6A24'));
      canvas.drawRect(Skia.XYWHRect(6.6, 6, 1.2, 9), paintOf('#FFF0B8', 0.8));
      canvas.drawOval(Skia.XYWHRect(1, 1, 14, 7.5), radial(6, 3, 10, ['#FFF6D2', '#E2BD5E', '#7A5A1C'], [0, 0.45, 1]));
    },
    { pad: 1, density: 3, stand: { colour: '#D8B558', shape: { w: 16, h: 15, parts: [{ d: 'M6 6h4v9h-4Z' }, { d: 'M1 4.7a7 3.7 0 1 1 14 0a7 3.7 0 1 1 -14 0Z' }] } } },
  );
}

export function bellSheet(): Sheet {
  const { w, h } = BELL;
  const outline = `M7 ${h - 9} Q5 13 33 12 Q61 13 59 ${h - 9} Q33 ${h - 1} 7 ${h - 9} Z`;
  const foot = `M2 ${h - 6.5}a${w / 2 - 2} 6.5 0 1 1 ${w - 4} 0a${w / 2 - 2} 6.5 0 1 1 ${4 - w} 0Z`;
  return drawSheet(
    'bell',
    w,
    h,
    (canvas) => {
      canvas.drawOval(Skia.XYWHRect(3, h - 9, w + 4, 13), blurred(paintOf('#000000', 0.6), 3.5));
      // Lacquered foot.
      canvas.drawOval(Skia.XYWHRect(2, h - 13, w - 4, 13), paintOf('#120D0A'));
      canvas.drawOval(Skia.XYWHRect(3, h - 14.5, w - 6, 12), radial(20, h - 12, 44, ['#6A5546', '#2B1F18', '#140D09'], [0, 0.4, 1]));
      canvas.save();
      canvas.clipPath(svg(outline), ClipOp.Intersect, true);
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), radial(23, 20, 44, ['#FFF3C4', '#EBC768', '#B78A32', '#5F4212'], [0, 0.28, 0.64, 1]));
      // The room in the brass: a dark horizon, and light coming back off the shelf.
      canvas.drawPath(svg(`M4 29 Q33 37 62 27 L62 34 Q33 44 4 35 Z`), blurred(paintOf('#3F2A0B', 0.42), 1.8));
      canvas.drawPath(svg(`M6 ${h - 12} Q33 ${h - 3} 60 ${h - 12}`), blurred(paintOf('#FFE7A0', 0.75, 2), 0.8));
      canvas.drawPath(svg('M15 27 Q16 18 27 16'), blurred(paintOf('#FFFFFF', 0.95, 3.4), 1));
      canvas.drawCircle(49, 21, 1.3, paintOf('#FFFFFF', 0.7));
      canvas.restore();
      canvas.drawPath(svg(`M7 ${h - 9} Q33 ${h - 1} 59 ${h - 9}`), paintOf('#4A3210', 0.9, 1.1));
    },
    { pad: 6, density: 3, stand: { colour: '#CDA64B', shape: { w, h, parts: [{ d: foot, colour: '#241A14' }, { d: outline }] } } },
  );
}

/** The engraved plate on the top rail. */
export function plateSheet(w: number): Sheet {
  const h = 24;
  return drawSheet(
    'plate',
    w,
    h,
    (canvas) => {
      const shape = Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), 3, 3);
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(1, 2.5, w, h), 3, 3), blurred(paintOf('#000000', 0.6), 2));
      canvas.save();
      canvas.clipRRect(shape, ClipOp.Intersect, true);
      between(canvas, w, h, ['#E9CD86', '#C79F4B', '#9C762B'], 'both');
      const brushed = noisePaint(canvas, '#FFFFFF', { fx: 0.01, fy: 0.9, octaves: 2, seed: 7, gain: 1.4, floor: 0.45, once: true });
      brushed.setBlendMode(BlendMode.SoftLight);
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), brushed);
      canvas.restore();
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(0.6, 0.6, w - 1.2, h - 1.2), 3, 3), paintOf('#5E4212', 0.7, 1));
      edge(canvas, 3, 1.6, w - 3, 1.6, '#FFF3CE', 0.8, 0.9);
      for (const x of [8, w - 8]) {
        canvas.drawCircle(x, h / 2, 2.9, radial(x - 1, h / 2 - 1, 4, ['#FFF1C2', '#8D6A26'], [0, 1]));
        edge(canvas, x - 1.7, h / 2 + 1.2, x + 1.7, h / 2 - 1.2, '#3A280A', 0.9, 0.9);
      }
    },
    { pad: 5, density: 3, rank: 0, stand: { colour: '#C6A24E', radius: 3 } },
  );
}

/** A small framed slate, for the sign by the bell and the strip on the lip. */
export function signSheet(w: number, h: number, name: string): Sheet {
  return drawSheet(
    `sign-${name}`,
    w,
    h,
    (canvas) => {
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(2, 3, w, h), 4, 4), blurred(paintOf('#000000', 0.55), 3));
      canvas.save();
      canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), 4, 4), ClipOp.Intersect, true);
      oak(canvas, w, h, 'x', 60, 2.4, true);
      edge(canvas, 0, 0.8, w, 0.8, '#F0CFA4', 0.55, 1.4);
      canvas.restore();
      const face = Skia.RRectXY(Skia.XYWHRect(3.5, 3.5, w - 7, h - 7), 2, 2);
      canvas.save();
      canvas.clipRRect(face, ClipOp.Intersect, true);
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paintOf('#1D2925'));
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), noisePaint(canvas, colour.white, { fx: 0.02, fy: 0.08, octaves: 4, seed: 12, gain: 0.7, floor: 0.45, once: true }));
      canvas.restore();
      canvas.drawRRect(face, paintOf('#0C1210', 0.8, 1.2));
    },
    { pad: 7, stand: { colour: '#7A5130', shape: { w, h, parts: [{ d: `M2 0H${w - 2}L${w} 2V${h - 2}L${w - 2} ${h}H2L0 ${h - 2}V2Z` }, { d: `M3.5 3.5H${w - 3.5}V${h - 3.5}H3.5Z`, colour: '#222D28' }] } } },
  );
}
