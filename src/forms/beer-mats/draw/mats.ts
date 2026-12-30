import { BlendMode, BlurStyle, ClipOp, Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import { C, type MatDesign, type MatShape } from '../palette';
import { seededFrom } from '../seed';
import { drawEmblem } from './emblems';
import { drawSheet, noise, paintOf, pathOf, wearDown, type Sheet, type StandIn } from './sheet';

/** Outline of a mat, or of a ring printed `inset` in from its edge. */
export function outline(shape: MatShape, s: number, inset: number): string {
  if (shape === 'round') {
    const r = s / 2 - inset;
    return `M${s / 2 - r} ${s / 2}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
  }
  const r = Math.max(2, s * 0.135 - inset * 0.7);
  const a = inset;
  const b = s - inset;
  return `M${a + r} ${a}H${b - r}Q${b} ${a} ${b} ${a + r}V${b - r}Q${b} ${b} ${b - r} ${b}H${a + r}Q${a} ${b} ${a} ${b - r}V${a + r}Q${a} ${a} ${a + r} ${a}Z`;
}

/** A mat in one flat colour. */
export const plainMat = (shape: MatShape, s: number, colour: string): StandIn => ({ colour, radius: shape === 'round' ? s / 2 : s * 0.135 });

/** Evenly spaced places along a ring `inset` in from the edge. */
export function along(shape: MatShape, s: number, inset: number, gap: number): { x: number; y: number }[] {
  if (shape === 'round') {
    const r = s / 2 - inset;
    const count = Math.round((Math.PI * 2 * r) / gap);
    return Array.from({ length: count }, (_, i) => {
      const angle = (i * Math.PI * 2) / count;
      return { x: s / 2 + Math.cos(angle) * r, y: s / 2 + Math.sin(angle) * r };
    });
  }
  const from = inset + s * 0.07;
  const run = s - from * 2;
  const count = Math.round(run / gap);
  return Array.from({ length: count + 1 }, (_, i) => from + (run * i) / count).flatMap((at) => [
    { x: at, y: inset },
    { x: at, y: s - inset },
    { x: inset, y: at },
    { x: s - inset, y: at },
  ]);
}

/** The thickness of the board, seen because the light is from the top left. */
export function edge(canvas: SkCanvas, shape: MatShape, s: number, colour: string) {
  const t = Math.max(1.2, s * 0.014);
  canvas.save();
  canvas.translate(t * 0.5, t);
  canvas.drawPath(pathOf(outline(shape, s, 0)), paintOf(colour));
  canvas.restore();
}

/** Lamp light across the top, a darker heel, and a hairline on the lit rim. */
export function light(canvas: SkCanvas, shape: MatShape, s: number, strength: number) {
  const sheen = paintOf('#000000');
  sheen.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: s * 0.15, y: 0 },
      { x: s * 0.8, y: s },
      [`rgba(255,240,205,${strength})`, 'rgba(255,240,205,0)', 'rgba(30,12,0,0.22)'].map((c) => Skia.Color(c)),
      [0, 0.45, 1],
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, 0, s, s), sheen);
  canvas.drawPath(pathOf(outline(shape, s, 0.4)), paintOf('#FFF3D6', 0.28, 0.8));
}

/** A dried ring from the foot of a wet glass. */
export function wetRing(canvas: SkCanvas, x: number, y: number, r: number, alpha: number, seed: string) {
  const random = seededFrom(seed);
  const start = random() * 360;
  const box = Skia.XYWHRect(x - r, y - r, r * 2, r * 2);
  // Never one clean circle: two broken passes of different weight.
  for (const [width, strength, sweep, shift] of [
    [r * 0.085, 1, 300, 0],
    [r * 0.17, 0.42, 215, 70],
    [r * 0.03, 0.9, 350, 160],
  ]) {
    const paint = paintOf('#1C0B02', alpha * strength, width);
    paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, width * 0.16, true));
    const path = Skia.PathBuilder.Make().addArc(box, start + shift, sweep).build();
    canvas.drawPath(path, paint);
  }
}

export function shadowSheet(shape: MatShape, size: number): Sheet {
  const s = Math.round(size);
  const pad = Math.ceil(s * 0.16);
  return drawSheet(
    `shadow-${shape}-${s}`,
    s,
    s,
    (canvas) => {
      const soft = paintOf('#120600', 0.55);
      soft.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s * 0.045, true));
      canvas.translate(s * 0.02, s * 0.045);
      canvas.drawPath(pathOf(outline(shape, s, 0)), soft);
      const contact = paintOf('#120600', 0.5);
      contact.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s * 0.012, true));
      canvas.translate(-s * 0.008, -s * 0.026);
      canvas.drawPath(pathOf(outline(shape, s, 0)), contact);
    },
    { pad, density: 1.5, rank: 2 },
  );
}

/** Pixels to a point: fewer on the big one that is held up. */
export const densityFor = (s: number) => (s > 160 ? 2 : 2.5);

export const BACK_VARIANTS = 4;

/** The plain side: grey-brown pulp, a ghost of a printed ring, scuffs. */
export function backSheet(shape: MatShape, size: number, variant: number): Sheet {
  const s = Math.round(size);
  return drawSheet(`back-${shape}-${s}-${variant}`, s, s, (canvas) => {
    const random = seededFrom(`back${shape}${variant}`);
    edge(canvas, shape, s, '#9E8A62');
    canvas.save();
    canvas.clipPath(pathOf(outline(shape, s, 0)), ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(0, 0, s, s), paintOf(C.board));
    noise(canvas, s, s, 0.05, 0.05, 0.42, { octaves: 2, seed: variant + 2 });
    noise(canvas, s, s, 0.75, 0.9, 0.8, { seed: variant + 9 });
    // Fibres in the pulp, light and dark.
    const flecks = Math.round((s * s) / 95);
    const [dark, pale] = [paintOf('#5E4722', 0.3, 0.45), paintOf('#FFF6DC', 0.5, 0.45)];
    for (let i = 0; i < flecks; i++) {
      const x = random() * s;
      const y = random() * s;
      const tone = random() > 0.4 ? dark : pale;
      const turn = random() * Math.PI;
      const long = 0.8 + random() * 2.6;
      canvas.drawLine(x, y, x + Math.cos(turn) * long, y + Math.sin(turn) * long, tone);
    }
    canvas.drawPath(pathOf(outline(shape, s, s * 0.055)), paintOf(C.boardPrint, 0.55, 1));
    canvas.drawPath(pathOf(outline(shape, s, s * 0.085)), paintOf(C.boardPrint, 0.3, 0.6));
    if (variant % 2 === 1) wetRing(canvas, s * (0.25 + random() * 0.5), s * (0.2 + random() * 0.5), s * 0.36, 0.13, `b${variant}`);
    // Softened, slightly grubby rim.
    const rim = paintOf('#6B5227', 0.34, s * 0.05);
    rim.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s * 0.02, true));
    canvas.drawPath(pathOf(outline(shape, s, 0)), rim);
    light(canvas, shape, s, 0.24);
    canvas.restore();
  }, { pad: 4, density: densityFor(s), stand: plainMat(shape, s, C.board) });
}

/** Where each layout leaves room for words, as fractions of the mat. */
export const PRINT = {
  ring: { emblem: 0.225, name: 0.505, date: 0.755, width: 0.74 },
  band: { emblem: 0.215, name: 0.5, date: 0.765, width: 0.69 },
  disc: { emblem: 0.27, name: 0.49, date: 0.725, width: 0.63 },
  crest: { emblem: 0.5, name: 0.46, date: 0.735, width: 0.76 },
} as const;

/** Its colour, its rim and whatever the name is printed on. */
function faceStand({ shape, colour, ink, layout, ground }: MatDesign, s: number): StandIn {
  const parts: NonNullable<StandIn['shape']>['parts'][number][] = [{ d: outline(shape, s, 0) }];
  if (layout === 'band') {
    const inset = s * (ground === 'beads' || ground === 'checks' ? 0.122 : 0.068);
    const r = s / 2 - inset;
    const half = shape === 'round' ? Math.sqrt(r * r - (s * 0.165) ** 2) : r;
    const [left, right, top, foot] = [s / 2 - half, s / 2 + half, s * 0.335, s * 0.665];
    const side = (y: number, x: number) => (shape === 'round' ? `A${r} ${r} 0 0 1 ${x} ${y}` : `L${x} ${y}`);
    parts.push({ d: `M${left} ${top}H${right}${side(foot, right)}H${left}${side(top, left)}Z`, colour: C.cream });
  }
  if (layout === 'disc') parts.push({ d: outline(shape, s, s * (shape === 'round' ? 0.15 : 0.155)), colour: C.cream });
  parts.push({ d: outline(shape, s, s * 0.042), stroke: s * 0.016, colour: ink });
  return { colour, shape: { w: s, h: s, parts } };
}

/** The printed side. Words are laid over it as text, so they stay readable. */
export function faceSheet(design: MatDesign, size: number): Sheet {
  const s = Math.round(size);
  const { shape, colour, ink, layout, ground, emblem, seed } = design;
  const key = `face-${shape}-${colour}-${layout}-${ground}-${emblem}-${seed}-${s}`;
  return drawSheet(key, s, s, (canvas) => {
    const random = seededFrom(key);
    const ring = (inset: number) => pathOf(outline(shape, s, s * inset));
    edge(canvas, shape, s, '#C2AE82');
    canvas.save();
    canvas.clipPath(ring(0), ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(0, 0, s, s), paintOf(colour));

    drawGround(canvas, design, s);

    canvas.drawPath(ring(0.042), paintOf(ink, 0.95, s * 0.016));
    if (ground === 'beads') {
      along(shape, s, s * 0.083, s * 0.062).forEach(({ x, y }) => canvas.drawCircle(x, y, s * 0.0115, paintOf(ink, 0.9)));
      canvas.drawPath(ring(0.122), paintOf(ink, 0.85, s * 0.008));
    } else if (ground === 'checks') {
      along(shape, s, s * 0.082, s * 0.07).forEach(({ x, y }) => {
        canvas.drawCircle(x, y, s * 0.021, paintOf(ink, 0.24));
      });
      canvas.drawPath(ring(0.118), paintOf(ink, 0.85, s * 0.008));
    } else {
      canvas.drawPath(ring(0.068), paintOf(ink, 0.85, s * 0.006));
    }

    if (layout === 'band') {
      canvas.save();
      canvas.clipPath(ring(ground === 'beads' || ground === 'checks' ? 0.122 : 0.068), ClipOp.Intersect, true);
      canvas.drawRect(Skia.XYWHRect(0, s * 0.335, s, s * 0.33), paintOf(C.cream));
      canvas.drawRect(Skia.XYWHRect(0, s * 0.355, s, s * 0.009), paintOf(design.nameInk, 0.8));
      canvas.drawRect(Skia.XYWHRect(0, s * 0.637, s, s * 0.009), paintOf(design.nameInk, 0.8));
      canvas.restore();
    }
    if (layout === 'disc') {
      const inner = shape === 'round' ? 0.15 : 0.155;
      canvas.drawPath(ring(inner), paintOf(C.cream));
      canvas.drawPath(ring(inner + 0.022), paintOf(design.nameInk, 0.8, s * 0.007));
    }
    const at = PRINT[layout];
    if (layout === 'crest') drawEmblem(canvas, emblem, s / 2, s * 0.49, s * 0.66, ink, 0.17);
    else drawEmblem(canvas, emblem, s / 2, s * at.emblem, s * (layout === 'disc' ? 0.135 : 0.17), layout === 'disc' ? design.nameInk : ink);
    if (layout === 'crest') {
      // Three small marks where the other layouts put an emblem.
      [-1, 0, 1].forEach((i) => drawEmblem(canvas, emblem, s / 2 + i * s * 0.13, s * (0.215 + Math.abs(i) * 0.02), s * (i ? 0.075 : 0.105), ink));
    }

    // Ink never sits perfectly on board: it is flecked, rubbed and stained.
    wearDown(canvas, s, random);
    for (let i = 0; i < s * 0.4; i++) {
      canvas.drawCircle(random() * s, random() * s, 0.2 + random() * 0.45, paintOf(C.board, 0.5));
    }
    // Knocked corners show the board underneath.
    along(shape, s, 0.3, s * 0.05).forEach(({ x, y }) => {
      if (random() > 0.72) canvas.drawCircle(x, y, s * (0.004 + random() * 0.011), paintOf(C.board, 0.85));
    });
    if (random() > 0.45) {
      wetRing(canvas, s * (0.12 + random() * 0.76), s * (0.05 + random() * 0.5), s * 0.37, 0.24, key);
    }
    light(canvas, shape, s, 0.16);
    canvas.restore();
  }, { pad: 4, density: densityFor(s), stand: faceStand(design, s) });
}

function drawGround(canvas: SkCanvas, { ground, ink }: MatDesign, s: number) {
  if (ground === 'rays') {
    const count = 20;
    const paint = paintOf(ink, 0.13);
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const b = a + Math.PI / count;
      canvas.drawPath(
        pathOf(`M${s / 2} ${s / 2}L${s / 2 + Math.cos(a) * s} ${s / 2 + Math.sin(a) * s}L${s / 2 + Math.cos(b) * s} ${s / 2 + Math.sin(b) * s}Z`),
        paint,
      );
    }
  }
  if (ground === 'pinstripe') {
    const paint = paintOf(ink, 0.12, s * 0.008);
    for (let y = s * 0.03; y < s; y += s * 0.036) canvas.drawLine(0, y, s, y, paint);
  }
  if (ground === 'plain' || ground === 'beads') {
    const glow = paintOf('#000000');
    glow.setShader(
      Skia.Shader.MakeRadialGradient({ x: s / 2, y: s * 0.45 }, s * 0.6, [Skia.Color('rgba(255,236,190,0.16)'), Skia.Color('rgba(0,0,0,0.16)')], [0, 1], TileMode.Clamp),
    );
    glow.setBlendMode(BlendMode.SrcOver);
    canvas.drawRect(Skia.XYWHRect(0, 0, s, s), glow);
  }
}
