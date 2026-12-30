import { TileMode, BlurStyle, Skia } from '@shopify/react-native-skia';

import { drawSheet, inkPaint, type Sheet } from './paper';

/** Foyer fittings, drawn the same way as the paper: once, then an image. */

const metal = (from: { x: number; y: number }, to: { x: number; y: number }, colours: string[]) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    Skia.Shader.MakeLinearGradient(from, to, colours.map((c) => Skia.Color(c)), null, TileMode.Clamp),
  );
  return paint;
};

/** The brass mouth of the ticket machine, which tickets hang from. */
export function slotSheet(w: number): Sheet {
  const h = 9;
  return drawSheet(`slot-${w}`, w, h, 10, (canvas) => {
    const plate = Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), 3, 3);
    const shadow = inkPaint('#0A0103', 0.8);
    shadow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 3, true));
    canvas.save();
    canvas.translate(1, 4);
    canvas.drawRRect(plate, shadow);
    canvas.restore();
    canvas.drawRRect(
      plate,
      metal({ x: 0, y: 0 }, { x: 0, y: h }, ['#F3CF84', '#B98636', '#7A5019', '#A97A30']),
    );
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(11, 4, w - 22, 2.6), 1.3, 1.3),
      inkPaint('#1A0508'),
    );
    for (const x of [5.5, w - 5.5]) {
      canvas.drawCircle(x, h / 2, 1.9, inkPaint('#5E3C10'));
      canvas.drawLine(x - 1.2, h / 2 - 1, x + 1.2, h / 2 + 1, inkPaint('#F3CF84', 0.9, 0.7));
    }
  }, { rank: 0, stand: { colour: '#B98636', radius: 3 } });
}

/** Rope barrier across an empty foyer. */
export function ropeSheet(w: number, h: number): Sheet {
  return drawSheet(`rope-${w}-${h}`, w, h, 8, (canvas) => {
    const posts = [w * 0.13, w * 0.5, w * 0.87];
    const topY = 14;
    const baseY = h - 12;
    for (const x of posts) {
      const shade = inkPaint('#050001', 0.65);
      shade.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 4, true));
      canvas.drawOval(Skia.XYWHRect(x - 17, baseY - 1, 42, 13), shade);
    }
    for (let index = 0; index < posts.length - 1; index++) {
      const [from, to] = [posts[index] + 4, posts[index + 1] - 4];
      const sag = Math.min(h * 0.42, 62);
      const rope = (dy: number) =>
        Skia.Path.MakeFromSVGString(
          `M${from} ${topY + 13 + dy} C${from + (to - from) * 0.22} ${topY + 13 + sag + dy} ` +
            `${to - (to - from) * 0.22} ${topY + 13 + sag + dy} ${to} ${topY + 13 + dy}`,
        ) ?? Skia.Path.Make();
      canvas.drawPath(rope(1.5), inkPaint('#3A060E', 1, 12));
      canvas.drawPath(rope(0), inkPaint('#8E1B2C', 1, 9));
      canvas.drawPath(rope(-2.2), inkPaint('#D0505F', 0.55, 2.2));
      for (const x of [from + 1, to - 1]) {
        canvas.drawCircle(x, topY + 14, 5.5, metal({ x: x - 5, y: 0 }, { x: x + 5, y: 0 }, ['#F3CF84', '#8A5C1E']));
      }
    }
    const brass = ['#7A5019', '#F6D893', '#B98636', '#5E3C10'];
    for (const x of posts) {
      canvas.drawOval(
        Skia.XYWHRect(x - 19, baseY - 7, 38, 13),
        metal({ x: x - 19, y: 0 }, { x: x + 19, y: 0 }, brass),
      );
      canvas.drawRect(
        Skia.XYWHRect(x - 3.5, topY, 7, baseY - topY),
        metal({ x: x - 3.5, y: 0 }, { x: x + 3.5, y: 0 }, brass),
      );
      canvas.drawRRect(
        Skia.RRectXY(Skia.XYWHRect(x - 5.5, topY + 7, 11, 13), 2, 2),
        metal({ x: x - 5.5, y: 0 }, { x: x + 5.5, y: 0 }, brass),
      );
      canvas.drawCircle(x, topY - 2, 7.5, metal({ x: x - 7, y: topY - 9 }, { x: x + 7, y: topY + 6 }, ['#FBE6B0', '#C99A45', '#5E3C10']));
    }
  });
}
