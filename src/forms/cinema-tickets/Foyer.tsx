import { BlendMode, ClipOp, PaintStyle, Skia, TileMode, type SkPaint } from '@shopify/react-native-skia';
import { memo } from 'react';
import { PixelRatio, Platform } from 'react-native';

import { grainShader, type Grain } from '../shared/noiseTile';
import { SheetImage } from '../shared/SheetImage';
import { sheetOf } from '../shared/sheets';
import type { FoyerLayout } from './layout';
import { colour } from './palette';

const FAN = 26;

/** Rows of overlapping fans: picture-house carpet. */
function carpetPattern(width: number, height: number): string {
  let d = '';
  for (let row = 0; row * FAN * 0.5 < height + FAN; row++) {
    const offset = row % 2 ? FAN : 0;
    for (let x = offset; x < width + FAN; x += FAN * 2) {
      const y = row * FAN * 0.5 + FAN;
      for (const r of [FAN, FAN * 0.7, FAN * 0.4]) {
        d += `M${x - r} ${y} A${r} ${r} 0 0 1 ${x + r} ${y} `;
      }
    }
  }
  return d;
}

function fringe(width: number, y: number): string {
  let d = '';
  for (let x = 1; x < width; x += 3.2) d += `M${x} ${y} l${(x % 5) * 0.16 - 0.3} 8 `;
  return d;
}

interface At { x: number; y: number }
const tint = (colours: string[]) => colours.map((one) => Skia.Color(one));

function linear(from: At, to: At, colours: string[], stops: number[] | null = null, mode = TileMode.Clamp): SkPaint {
  const paint = Skia.Paint();
  paint.setShader(Skia.Shader.MakeLinearGradient(from, to, tint(colours), stops, mode));
  return paint;
}

function radial(c: At, r: number, colours: string[], stops: number[]): SkPaint {
  const paint = Skia.Paint();
  paint.setShader(Skia.Shader.MakeRadialGradient(c, r, tint(colours), stops, TileMode.Clamp));
  return paint;
}

function line(hex: string, width: number, alpha = 1): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(hex));
  paint.setAlphaf(alpha);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  return paint;
}

const blended = (paint: SkPaint, mode: BlendMode, alpha = 1) => {
  paint.setBlendMode(mode);
  paint.setAlphaf(alpha);
  return paint;
};

function weave(density: number, grain: Grain): SkPaint {
  const paint = Skia.Paint();
  paint.setShader(grainShader({ ...grain, coloured: true }, density));
  return paint;
}

/**
 * In a browser Skia's live canvas shows its colours as Display P3, which makes
 * reds deeper than the palette says. The room was one until it became a picture,
 * and is still to look as it did: the same colours, said in sRGB.
 */
function asOnCanvas(): SkPaint {
  const { ColorFilter } = Skia;
  const paint = Skia.Paint();
  paint.setColorFilter(ColorFilter.MakeCompose(ColorFilter.MakeLinearToSRGBGamma(), ColorFilter.MakeCompose(
    ColorFilter.MakeMatrix([
      1.22494, -0.22494, 0, 0, 0,
      -0.04206, 1.04206, 0, 0, 0,
      -0.01964, -0.07864, 1.09827, 0, 0,
      0, 0, 0, 1, 0,
    ]),
    ColorFilter.MakeSRGBToLinearGamma(),
  )));
  return paint;
}

function roomSheet(width: number, height: number, hemY: number) {
  // As fine as the screen, but no finer than the paper that hangs in front.
  const density = Math.min(2, PixelRatio.get());
  const carpetH = height - hemY;
  return sheetOf(`cinema-tickets/room-${width}-${height}-${hemY}-${density}`, width, height, (canvas) => {
    const all = Skia.XYWHRect(0, 0, width, height);
    if (Platform.OS === 'web') canvas.saveLayer(asOnCanvas());
    canvas.drawRect(all, radial({ x: width / 2, y: height * 0.2 }, height * 0.72, [colour.velvetLit, colour.velvetMid, colour.velvetDark], [0, 0.58, 1]));

    // Folds: a wide and a narrow pleat out of step, so none repeat exactly.
    canvas.drawRect(all, blended(
      linear({ x: 0, y: 0 }, { x: 37, y: 0 }, ['#000000', '#6d6d6d', '#ffffff', '#8a8a8a', '#1c1c1c', '#000000'], [0, 0.28, 0.42, 0.56, 0.86, 1], TileMode.Repeat),
      BlendMode.SoftLight,
    ));
    canvas.drawRect(all, blended(
      linear({ x: 0, y: 0 }, { x: 91, y: 3 }, ['#ffffff', '#6b6b6b', '#ffffff', '#b5b5b5', '#ffffff'], [0, 0.22, 0.5, 0.74, 1], TileMode.Repeat),
      BlendMode.Multiply, 0.55,
    ));
    canvas.drawRect(all, blended(weave(density, { freqX: 0.6, freqY: 0.08, octaves: 3, seed: 4 }), BlendMode.SoftLight, 0.4));

    const floor = Skia.XYWHRect(0, hemY, width, carpetH);
    canvas.drawRect(floor, linear({ x: 0, y: hemY }, { x: 0, y: height }, ['#3A0F17', '#2A0A10', '#19060A']));
    canvas.save();
    canvas.clipRect(floor, ClipOp.Intersect, true);
    canvas.translate(0, hemY);
    canvas.drawPath(Skia.Path.MakeFromSVGString(carpetPattern(width, carpetH))!, line('#8E3A2E', 1.5, 0.3));
    canvas.restore();
    canvas.drawRect(floor, blended(weave(density, { freqX: 0.7, freqY: 0.7, octaves: 2, seed: 8 }), BlendMode.SoftLight, 0.8));

    // Shadow the curtain throws on the floor, then the hem itself.
    canvas.drawRect(Skia.XYWHRect(0, hemY, width, 38), linear({ x: 0, y: hemY }, { x: 0, y: hemY + 38 }, ['rgba(8,1,3,0.8)', 'rgba(8,1,3,0)']));
    const threads = Skia.Path.MakeFromSVGString(fringe(width, hemY))!;
    canvas.drawPath(threads, line('#9A6E28', 1.9));
    canvas.drawPath(threads, line('#E8BE6A', 0.7));
    canvas.drawRect(Skia.XYWHRect(0, hemY - 5, width, 6), linear({ x: 0, y: hemY - 5 }, { x: 0, y: hemY + 1 }, ['#EBC477', '#B07F2F', '#6E4A17']));

    canvas.drawRect(all, radial({ x: width / 2, y: height * 0.4 }, height * 0.68, ['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(10,1,3,0.55)'], [0, 0.55, 1]));
    if (Platform.OS === 'web') canvas.restore();
  }, { density, opaque: true, rank: 2, stand: { colour: colour.velvetMid } });
}

/**
 * The room: a lit velvet curtain, its gold hem, and the carpet the stubs fall
 * on. Painted once per screen size, like the paper: as a live canvas it held the
 * page up for over half a second while the graphics card was told how to draw it.
 */
export const Foyer = memo(function Foyer({ layout: { width, height, hemY } }: { layout: FoyerLayout }) {
  return <SheetImage sheet={roomSheet(width, height, hemY)} />;
});
