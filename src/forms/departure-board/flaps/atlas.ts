import {
  BlendMode,
  ClipOp,
  Skia,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkTypeface,
} from '@shopify/react-native-skia';

import { TONES, tonePaint, type Tone } from '../palette';
import { ADVANCE, splitOf, type CellSize } from '../metrics';
import { CHARSET } from '../text';

/** Pictures of a flap part-way through falling, per half turn. */
export const PHASES = 4;
/** How tall the flap looks in each phase, as a share of half a cell. */
const PHASE_HEIGHT = [0.93, 0.7, 0.42, 0.14];
/** Space between pictures so neighbours never bleed in. */
const MARGIN = 2;

/** Space Mono's line metrics, in ems: where React Native puts the baseline. */
const ASCENT = 1.12;
const DESCENT = 0.361;

/** Where one size class sits in the atlas. All numbers are texture pixels. */
export interface AtlasBlock {
  x: number;
  y: number;
  /** Cell size and the step from one picture to the next. */
  width: number;
  height: number;
  half: number;
  stepX: number;
  /** Height of one tone's group of rows. */
  group: number;
}

export interface FlapAtlas {
  image: SkImage;
  /** Texture pixels per point. */
  scale: number;
  big: AtlasBlock;
  small: AtlasBlock;
}

function block(x: number, y: number, size: CellSize, scale: number): AtlasBlock {
  const width = Math.round(size.width * scale);
  // Even, so that both halves are whole pixels.
  const height = Math.round((size.height * scale) / 2) * 2;
  const half = height / 2;
  return {
    x,
    y,
    width,
    height,
    half,
    stepX: width + MARGIN,
    group: height + MARGIN + PHASES * 2 * (half + MARGIN),
  };
}

/** Draw one whole tile, as if at rest, with its top-left at 0,0. */
function drawTile(
  canvas: SkCanvas,
  part: AtlasBlock,
  size: CellSize,
  scale: number,
  typeface: SkTypeface,
  char: string,
  tone: Tone,
) {
  const { width, height, half } = part;
  const { ink, tile } = tonePaint[tone];
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: 0, y: height },
      tile.map((value) => Skia.Color(value)),
      [0, 0.5, 0.5, 1],
      TileMode.Clamp,
    ),
  );
  const radius = 2.5 * scale;
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, width, height), radius, radius), paint);

  if (char !== ' ') {
    const font = Skia.Font(typeface, size.font * scale);
    font.setSubpixel(true);
    const text = Skia.Paint();
    text.setAntiAlias(true);
    text.setColor(Skia.Color(ink));
    const x = (width - size.font * ADVANCE * scale) / 2;
    const baseline = half + ((ASCENT - DESCENT) / 2) * size.font * scale;
    canvas.drawText(char, x, baseline, text, font);
  }

  // The split, and the pins the flaps hang from.
  const line = Skia.Paint();
  line.setColor(Skia.Color(tonePaint[tone].line));
  const { split, pin, alpha } = splitOf(size.height);
  line.setAlphaf(alpha);
  const bar = (x: number, wide: number, tall: number) =>
    canvas.drawRect(Skia.XYWHRect(x, half - (tall * scale) / 2, wide, tall * scale), line);
  bar(0, width, split);
  bar(0, 1.2 * scale, pin);
  bar(width - 1.2 * scale, 1.2 * scale, pin);
}

function drawBlock(
  canvas: SkCanvas,
  part: AtlasBlock,
  size: CellSize,
  scale: number,
  typeface: SkTypeface,
  tones: readonly Tone[],
) {
  const { width, height, half } = part;
  const shade = Skia.Paint();
  tones.forEach((tone, row) => {
    Array.from(CHARSET).forEach((char, column) => {
      const left = part.x + column * part.stepX;
      let top = part.y + row * part.group;
      const tile = () => drawTile(canvas, part, size, scale, typeface, char, tone);

      canvas.save();
      canvas.translate(left, top);
      tile();
      canvas.restore();
      top += height + MARGIN;

      // Phases 0…3 are the top flap falling; 4…7 the bottom flap arriving.
      for (let index = 0; index < PHASES * 2; index++) {
        const falling = index < PHASES;
        const tall = PHASE_HEIGHT[falling ? index : PHASES * 2 - 1 - index];
        canvas.save();
        canvas.translate(left, top);
        canvas.clipRect(Skia.XYWHRect(0, 0, width, half), ClipOp.Intersect, false);
        canvas.translate(0, falling ? half : 0);
        canvas.scale(1, tall);
        canvas.translate(0, -half);
        canvas.clipRect(Skia.XYWHRect(0, falling ? 0 : half, width, half), ClipOp.Intersect, false);
        tile();
        // Light comes from above: a flap darkens as it turns away from it.
        shade.setColor(
          Skia.Color(`rgba(0,0,0,${((1 - tall) * (falling ? 0.45 : 0.6)).toFixed(2)})`),
        );
        shade.setBlendMode(BlendMode.SrcATop);
        canvas.drawRect(Skia.XYWHRect(0, 0, width, height), shade);
        canvas.restore();
        top += half + MARGIN;
      }
    });
  });
}

/**
 * Every character in every tone, whole and part-way through falling, drawn
 * once into one image. A turning board is then a single `drawAtlas` call per
 * frame however many flaps are moving, instead of thousands of views.
 *
 * The image is large, and the caller's to dispose of.
 */
export function buildAtlas(
  typeface: SkTypeface,
  big: CellSize,
  small: CellSize,
  pixelRatio: number,
): FlapAtlas | null {
  const scale = Math.min(3, Math.max(2, pixelRatio));
  const bigBlock = block(0, 0, big, scale);
  const smallBlock = block(0, bigBlock.group, small, scale);
  const width = Math.ceil(CHARSET.length * Math.max(bigBlock.stepX, smallBlock.stepX));
  const height = Math.ceil(bigBlock.group + smallBlock.group * TONES.length);
  // A CPU surface: its snapshot can be used from any thread.
  const surface = Skia.Surface.Make(width, height);
  if (!surface) return null;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color('transparent'));
    // Names are only ever white, so the big class needs one tone.
    drawBlock(canvas, bigBlock, big, scale, typeface, ['white']);
    drawBlock(canvas, smallBlock, small, scale, typeface, TONES);
    surface.flush();
    return { image: surface.makeImageSnapshot(), scale, big: bigBlock, small: smallBlock };
  } finally {
    // The snapshot does not need it. On the web its pixels (11 MB on a phone)
    // are never given back otherwise, not even by the garbage collector.
    surface.dispose();
  }
}
