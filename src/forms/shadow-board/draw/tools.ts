import { BlendMode, ClipOp, Skia, StrokeCap, StrokeJoin, type SkCanvas, type SkPath } from '@shopify/react-native-skia';

import type { StandIn } from '../../shared/sheets';
import { C } from '../palette';
import { toolHeight } from '../size';
import { TOOL_H, TOOL_W, TOOLS, type Material, type Part, type ToolId } from '../tools/shapes';
import { blurred, drawSheet, glow as glowPaint, gradient, noise, paintOf, pathOf, wear, type Sheet } from './sheet';

/** Mix a colour with white (amount above 0) or black (below 0). */
export function shade(hex: string, amount: number): string {
  const to = amount > 0 ? 255 : 0;
  const k = Math.abs(amount);
  const part = (at: number) => Math.round(parseInt(hex.slice(at, at + 2), 16) * (1 - k) + to * k);
  return `rgb(${part(1)},${part(3)},${part(5)})`;
}

const painted = (hex: string) => [shade(hex, -0.34), shade(hex, 0.3), hex, shade(hex, -0.12), shade(hex, -0.42)];

/** Light to dark across each material: a rounded thing lit from the left. */
const MATERIALS: Record<Exclude<Material, 'accent'>, string[]> = {
  steel: ['#7E878E', '#F4F7F8', '#C3CBD1', '#A3ACB3', '#6C757C'],
  dark: ['#17181A', '#5A5D62', '#33353A', '#25272A', '#121314'],
  wood: ['#9A6430', '#E9BC7E', '#D09A57', '#BD8443', '#865425'],
  rubber: ['#1D1E20', '#4A4C50', '#2C2E31', '#242628', '#141516'],
  brass: ['#8E6A1C', '#FBE6A2', '#D9AF45', '#BF9330', '#7C5B15'],
  bristle: ['#241A13', '#5A4534', '#3F2F24', '#33261D', '#1C140E'],
  fleece: ['#C9BC9C', '#FFFBEE', '#F1E8D0', '#DDD0AE', '#A89873'],
  yellow: painted('#EFB71C'),
  amber: painted('#F0A53A'),
  blue: painted('#2F78AE'),
  glass: ['#7FA51E', '#E9FA9A', '#C8E84A', '#A9CC2C', '#6E9114'],
  neon: ['#A82A10', '#FFC79A', '#FF7A3C', '#EE5320', '#96240C'],
  paper: ['#C9C0A8', '#FFFFFF', '#F4EFE0', '#E0D8C2', '#A89F86'],
  green: painted('#3E8A52'),
};
const STOPS = [0, 0.24, 0.5, 0.76, 1];

const coloursOf = (material: Material, accent: string) =>
  material === 'accent' ? painted(accent) : MATERIALS[material];

/** One part, shaped: either a filled path or a line of a given width. */
function solid(part: Part): SkPath {
  const path = pathOf(part.d);
  if (!part.stroke) return path;
  return (
    Skia.Path.Stroke(path, { width: part.stroke, cap: StrokeCap.Butt, join: StrokeJoin.Round }) ?? path
  );
}

function drawPart(canvas: SkCanvas, part: Part, accent: string) {
  if (part.mark) {
    const colour = part.mark === 'dark' ? '#120A04' : '#FFFFFF';
    canvas.drawPath(pathOf(part.d), paintOf(colour, part.mark === 'dark' ? 0.42 : 0.4, part.stroke));
    return;
  }
  const path = solid(part);
  const box = path.getBounds();
  if (part.cut) {
    const hole = paintOf('#000000');
    hole.setBlendMode(BlendMode.Clear);
    canvas.drawPath(path, hole);
    // The lit lower edge of the hole, and the dark one above it.
    canvas.drawPath(path, paintOf('#1A0F06', 0.55, 1.5));
    return;
  }
  const across = part.dir ?? 'x';
  canvas.drawPath(
    path,
    gradient(
      { x: box.x, y: box.y },
      across === 'x' ? { x: box.x + box.width, y: box.y } : { x: box.x, y: box.y + box.height },
      coloursOf(part.m, accent),
      STOPS,
    ),
  );
  canvas.save();
  canvas.clipPath(path, ClipOp.Intersect, true);
  // Light falls off down its length, so long things are not one flat stripe.
  canvas.drawRect(
    Skia.XYWHRect(box.x - 2, box.y - 2, box.width + 4, box.height + 4),
    gradient(
      { x: box.x, y: box.y },
      across === 'x' ? { x: box.x, y: box.y + box.height } : { x: box.x + box.width, y: box.y },
      ['rgba(255,255,255,0.16)', 'rgba(255,255,255,0)', 'rgba(20,8,0,0.26)'],
      [0, 0.4, 1],
    ),
  );
  if (part.m === 'wood') {
    const long = across === 'x';
    noise(canvas, TOOL_W, TOOL_H, long ? 0.34 : 0.02, long ? 0.02 : 0.34, 0.8, { often: true, seed: 11, contrast: 2.4 });
  } else if (part.m === 'steel') {
    noise(canvas, TOOL_W, TOOL_H, 0.05, 0.5, 0.34, { often: true, seed: 6, contrast: 2.2 });
  } else if (part.m === 'fleece') {
    noise(canvas, TOOL_W, TOOL_H, 0.42, 0.42, 0.7, { often: true, seed: 8, contrast: 2.6 });
  } else {
    noise(canvas, TOOL_W, TOOL_H, 0.6, 0.6, 0.22, { often: true, seed: 4 });
  }
  // Bevel: a lit edge at the top left, a shaded one at the bottom right.
  canvas.save();
  canvas.translate(1.1, 1.1);
  canvas.drawPath(path, paintOf('#FFFFFF', 0.5, 1.5));
  canvas.restore();
  canvas.save();
  canvas.translate(-1.1, -1.1);
  canvas.drawPath(path, paintOf('#160A00', 0.42, 1.8));
  canvas.restore();
  canvas.restore();
  canvas.drawPath(path, paintOf('#1B0E04', 0.75, 1.1));
}


const inUnits = (canvas: SkCanvas, width: number, draw: () => void) => {
  canvas.save();
  canvas.scale(width / TOOL_W, width / TOOL_W);
  draw();
  canvas.restore();
};

/** Its shape, flat, to hold its place until it has been painted. */
const flatShape = (tool: ToolId, colour: string): StandIn => ({
  colour,
  shape: { w: TOOL_W, h: TOOL_H, parts: TOOLS[tool].parts.filter(({ mark, cut }) => !mark && !cut).map(({ d, stroke }) => ({ d, stroke })) },
});

/** The tool itself. */
export function toolSheet(tool: ToolId, accent: string, width: number): Sheet {
  const w = Math.round(width);
  return drawSheet(`tool-${tool}-${accent}-${w}`, w, toolHeight(w), (canvas) => {
    inUnits(canvas, w, () => TOOLS[tool].parts.forEach((part) => drawPart(canvas, part, accent)));
  }, { stand: flatShape(tool, '#8A8F93'), pad: 4, density: 3 });
}

/** Every part of the tool in one colour, drawn a little fatter if asked. */
function flat(canvas: SkCanvas, tool: ToolId, colour: string, fatter = 0, holes = true) {
  for (const part of TOOLS[tool].parts) {
    if (part.mark) continue;
    if (part.cut) {
      if (!holes) continue;
      const hole = paintOf('#000000');
      hole.setBlendMode(BlendMode.Clear);
      canvas.drawPath(pathOf(part.d), hole);
      continue;
    }
    const path = solid(part);
    canvas.drawPath(path, paintOf(colour));
    if (fatter > 0) canvas.drawPath(path, paintOf(colour, 1, fatter * 2));
  }
}

/** The shadow a tool throws, laid under it separately so that it can part from it. */
export function castSheet(tool: ToolId, width: number, soft: number): Sheet {
  const w = Math.round(width);
  return drawSheet(`cast-${tool}-${w}-${soft}`, w, toolHeight(w), (canvas) => {
    const layer = Skia.Paint();
    layer.setImageFilter(Skia.ImageFilter.MakeBlur(soft, soft, 3, null));
    canvas.saveLayer(layer);
    inUnits(canvas, w, () => flat(canvas, tool, '#1E0F02', 0, false));
    canvas.restore();
  }, { rank: 2, pad: 14, density: 1.5 });
}

/**
 * Its outline on the board: one coat of near-black, masked by hand with a line
 * round it, both of them chipped and rubbed thin where the tool has knocked.
 */
export function outlineSheet(tool: ToolId, width: number): Sheet {
  const w = Math.round(width);
  return drawSheet(`outline-${tool}-${w}`, w, toolHeight(w), (canvas) => {
    const seed = tool.length * 3 + tool.charCodeAt(0);
    canvas.saveLayer();
    inUnits(canvas, w, () => {
      flat(canvas, tool, C.line, 3.1, false);
      flat(canvas, tool, C.shadow, 0.5);
    });
    wear(canvas, w, toolHeight(w), 0.55, seed, 0.16, true);
    wear(canvas, w, toolHeight(w), 0.2, seed + 5, 0.7, true);
    canvas.restore();
  }, { stand: flatShape(tool, C.shadow), pad: 6, density: 2.5 });
}

/** The same outline alight, for when its tool is close or the lamp is on it. */
export function glowSheet(tool: ToolId, width: number): Sheet {
  const w = Math.round(width);
  return drawSheet(`glow-${tool}-${w}`, w, toolHeight(w), (canvas) => {
    const layer = Skia.Paint();
    layer.setImageFilter(Skia.ImageFilter.MakeBlur(3.2, 3.2, 3, null));
    canvas.saveLayer(layer);
    inUnits(canvas, w, () => flat(canvas, tool, '#FFE27A', 6, false));
    canvas.restore();
    canvas.saveLayer();
    inUnits(canvas, w, () => {
      flat(canvas, tool, '#FFF3C0', 3.2, false);
      flat(canvas, tool, C.shadow, 0.5);
    });
    canvas.restore();
  }, { rank: 3, pad: 14, density: 2 });
}

/** A bright steel hook, seen end on, with the shadow it throws on the board. */
export function pegSheet(size: number): Sheet {
  const w = Math.round(size * 10) / 10;
  const h = w * 1.55;
  return drawSheet(`peg-${w}`, w, h, (canvas) => {
    const pin = Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), w / 2, w / 2);
    canvas.save();
    canvas.translate(1.4, 2.2);
    canvas.drawRRect(pin, blurred(paintOf('#1E0F02', 0.7), 1.3));
    canvas.restore();
    canvas.drawRRect(pin, gradient({ x: 0, y: 0 }, { x: w, y: 0 }, ['#8D969D', '#FFFFFF', '#C5CDD3', '#727B82'], [0, 0.3, 0.6, 1]));
    canvas.drawCircle(w / 2, h - w / 2, w * 0.36, glowPaint({ x: w * 0.4, y: h - w * 0.62 }, w * 0.5, ['#FFFFFF', '#AAB3BA', '#7B848B']));
    canvas.drawRRect(pin, paintOf('#23180E', 0.7, 0.7));
  }, { stand: { colour: '#C5CDD3', radius: w / 2 }, pad: 4, density: 3 });
}
