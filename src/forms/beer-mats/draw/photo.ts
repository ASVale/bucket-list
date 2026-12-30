import { ClipOp, FilterMode, MipmapMode, Skia, TileMode } from '@shopify/react-native-skia';

import { C, type MatDesign } from '../palette';
import { PHOTO } from '../photo';
import { seededFrom } from '../seed';
import { along, densityFor, edge, light, outline, plainMat, wetRing } from './mats';
import { drawSheet, knownSheet, paintOf, pathOf, wearDown, type Sheet } from './sheet';

/** Ink on pulp: the blacks lift, the whites go to cream, and the colours lose a little. */
const INK = [
  0.78, 0.12, 0.03, 0, 0.055,
  0.07, 0.8, 0.03, 0, 0.042,
  0.06, 0.13, 0.64, 0, 0.03,
  0, 0, 0, 1, 0,
];

/** The dots of a cheap colour press, set on the slant. Compiled once and kept. */
const DOTS = `
uniform float cell;
half4 main(float2 p) {
  float2 at = fract(float2(p.x + p.y, p.y - p.x) * 0.7071 / cell) - 0.5;
  float gap = smoothstep(0.34, 0.66, length(at));
  return half4(half3(0.98, 0.93, 0.8) * gap * 0.3, gap * 0.3);
}`;
let dots: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

const nameOf = (design: MatDesign, picture: string, s: number) =>
  `photo-${design.shape}-${design.colour}-${design.seed}-${picture}-${s}`;

/** The mat with this picture on it, if its picture has been fetched before. */
export const knownPhotoSheet = (design: MatDesign, picture: string, size: number): Sheet | undefined =>
  knownSheet(nameOf(design, picture, Math.round(size)), densityFor(Math.round(size)));

/**
 * The printed side with a picture in place of the drawing. The words go on the
 * plain foot as text, like any other mat's. Printed, not pasted on: the picture
 * is in the press's inks and dots, and the same rubbing, stains and lamplight
 * lie over all of it. The sheet keeps the picture's file, to be painted from
 * whenever its turn comes; nothing unpacked outlives the drawing.
 */
function photoSheet(design: MatDesign, picture: string, bytes: Uint8Array, size: number): Sheet {
  const s = Math.round(size);
  const { shape, colour, ink } = design;
  const key = nameOf(design, picture, s);
  return drawSheet(key, s, s, (canvas) => {
    const random = seededFrom(key);
    const ring = (inset: number) => pathOf(outline(shape, s, s * inset));
    edge(canvas, shape, s, '#C2AE82');
    canvas.save();
    canvas.clipPath(ring(0), ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(0, 0, s, s), paintOf(colour));

    canvas.save();
    canvas.clipPath(ring(PHOTO.inset), ClipOp.Intersect, true);
    const at = s * PHOTO.inset;
    const across = s - at * 2;
    const inks = Skia.Paint();
    inks.setColorFilter(Skia.ColorFilter.MakeMatrix(INK));
    const image = unpack(bytes);
    if (image) {
      const short = Math.min(image.width(), image.height());
      canvas.drawImageRectOptions(
        image,
        Skia.XYWHRect((image.width() - short) / 2, (image.height() - short) / 2, short, short),
        Skia.XYWHRect(at, at, across, across),
        FilterMode.Linear,
        MipmapMode.Linear,
        inks,
      );
      // What is being recorded has a hold on it of its own.
      image.dispose();
    }
    dots ??= Skia.RuntimeEffect.Make(DOTS);
    if (dots) {
      const screen = Skia.Paint();
      screen.setShader(dots.makeShader([Math.max(1.1, s * 0.0095)]));
      canvas.drawRect(Skia.XYWHRect(at, at, across, across), screen);
    }
    // Darker towards the rim, where the ink pools.
    const pool = paintOf('#000000');
    pool.setShader(
      Skia.Shader.MakeRadialGradient({ x: s / 2, y: s * 0.44 }, s * 0.5, [Skia.Color('rgba(40,18,0,0)'), Skia.Color('rgba(40,18,0,0.32)')], [0.55, 1], TileMode.Clamp),
    );
    canvas.drawRect(Skia.XYWHRect(at, at, across, across), pool);
    canvas.drawRect(Skia.XYWHRect(0, s * PHOTO.foot, s, s), paintOf(colour));
    canvas.drawRect(Skia.XYWHRect(0, s * PHOTO.foot, s, s * 0.012), paintOf(ink, 0.92));
    canvas.drawRect(Skia.XYWHRect(0, s * (PHOTO.foot + 0.02), s, s * 0.005), paintOf(ink, 0.8));
    canvas.restore();

    canvas.drawPath(ring(0.036), paintOf(ink, 0.95, s * 0.016));
    canvas.drawPath(ring(PHOTO.inset), paintOf(ink, 0.9, s * 0.009));

    wearDown(canvas, s, random);
    for (let i = 0; i < s * 0.55; i++) {
      canvas.drawCircle(random() * s, random() * s, 0.2 + random() * 0.45, paintOf(C.board, 0.5));
    }
    along(shape, s, 0.3, s * 0.05).forEach(({ x, y }) => {
      if (random() > 0.66) canvas.drawCircle(x, y, s * (0.004 + random() * 0.012), paintOf(C.board, 0.85));
    });
    // Always a ring from a glass, and never across the middle of the picture.
    wetRing(canvas, s * (random() > 0.5 ? 0.88 : 0.12), s * (0.1 + random() * 0.2), s * 0.35, 0.22, key);
    light(canvas, shape, s, 0.2);
    canvas.restore();
  }, { pad: 4, density: densityFor(s), stand: plainMat(shape, s, colour) });
}

/** Print it from the bytes of a picture. Null if they are not one. */
export function printPhoto(design: MatDesign, picture: string, bytes: Uint8Array, size: number): Sheet | null {
  const image = unpack(bytes);
  if (!image) return null;
  image.dispose();
  return photoSheet(design, picture, bytes, size);
}

function unpack(bytes: Uint8Array) {
  const data = Skia.Data.fromBytes(bytes);
  try {
    return Skia.Image.MakeImageFromEncoded(data);
  } finally {
    data.dispose();
  }
}
