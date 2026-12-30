import type { Skia as TheSkia, SkCanvas, SkPicture } from '@shopify/react-native-skia';

import type * as Parts from '../parts';

/** The real CanvasKit, as in `sheets.test.ts`: the parts of a drawing must paint what the whole would. */
const fs = jest.requireActual<{ readFileSync(file: string): Uint8Array }>('fs');
let mockSkia: typeof TheSkia;

jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/types'),
  get Skia() {
    return mockSkia;
  },
}));

let parts: typeof Parts;
const { ClipOp } = jest.requireActual<{ ClipOp: { Intersect: number } }>('@shopify/react-native-skia/lib/commonjs/skia/types');
const [W, H] = [120, 90];

beforeAll(async () => {
  const start = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  const engine = await start({ wasmBinary: fs.readFileSync('node_modules/canvaskit-wasm/bin/full/canvaskit.wasm') });
  mockSkia = jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/web').JsiSkApi(engine);
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- once the engine is in
  parts = require('../parts');
}, 60_000);

const ink = (colour: string, alpha = 1) => {
  const paint = mockSkia.Paint();
  paint.setColor(mockSkia.Color(colour));
  paint.setAlphaf(alpha);
  paint.setAntiAlias(true);
  return paint;
};
const box = (x: number, y: number, w: number, h: number) => mockSkia.XYWHRect(x, y, w, h);
const setUp = (canvas: SkCanvas) => {
  canvas.scale(2, 2);
  canvas.translate(3, 3);
};

function painted(pictures: SkPicture[]): Uint8Array {
  const surface = mockSkia.Surface.Make(W * 2, H * 2)!;
  pictures.forEach((picture) => surface.getCanvas().drawPicture(picture));
  surface.flush();
  const image = surface.makeImageSnapshot();
  const pixels = Uint8Array.from(image.readPixels() as Uint8Array);
  image.dispose();
  surface.dispose();
  return pixels;
}

function whole(draw: (canvas: SkCanvas) => void): SkPicture[] {
  const recorder = mockSkia.PictureRecorder();
  const canvas = recorder.beginRecording(box(0, 0, W * 2, H * 2));
  setUp(canvas);
  draw(canvas);
  return [recorder.finishRecordingAsPicture()];
}

const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((value, at) => value === b[at]);
const inParts = (draw: (canvas: SkCanvas) => void) => parts.recordInParts(box(0, 0, W * 2, H * 2), setUp, draw);

/** A drawing with everything in it that a cut has to get right. */
function scene(canvas: SkCanvas) {
  for (let i = 0; i < 5; i++) canvas.drawRect(box(4 + i * 9, 4, 30, 20), ink('#B3202A', 0.5));
  // Moved without a `save`: what follows is drawn from here.
  canvas.translate(10, 12);
  canvas.rotate(7, 30, 30);
  for (let i = 0; i < 4; i++) canvas.drawCircle(20 + i * 12, 30, 14, ink('#1E56B0', 0.6));
  canvas.save();
  canvas.clipRect(box(0, 20, 70, 30), ClipOp.Intersect, true);
  for (let i = 0; i < 6; i++) canvas.drawRect(box(i * 10, 10, 8, 60), ink('#2B7A3D', 0.7));
  canvas.saveLayer(ink('#000000', 0.5));
  for (let i = 0; i < 5; i++) canvas.drawCircle(10 + i * 14, 34, 9, ink('#F2C230'));
  canvas.restore();
  canvas.restore();
  for (let i = 0; i < 5; i++) canvas.drawLine(0, i * 8, 90, 40 + i * 3, ink('#17181A', 0.8));
}

it('paints in parts exactly what it paints whole', () => {
  const [one, many] = [whole(scene), inParts(scene)];
  expect(many.length).toBeGreaterThan(3);
  expect(same(painted(many), painted(one))).toBe(true);
  [...one, ...many].forEach((picture) => picture.dispose());
});

it('never cuts while a layer is open', () => {
  const many = inParts((canvas) => {
    canvas.saveLayer(ink('#000000', 0.5));
    for (let i = 0; i < 20; i++) canvas.drawRect(box(i, i, 10, 10), ink('#B3202A'));
    canvas.restore();
  });
  expect(many).toHaveLength(1);
  many.forEach((picture) => picture.dispose());
});

it('carries every open save over a cut, with its moves and its clips', () => {
  const draw = (canvas: SkCanvas) => {
    for (let i = 0; i < 8; i++) canvas.drawRect(box(i * 6, 0, 20, 20), ink('#B3202A', 0.5));
    // Clipped without a save, by a shape that is given back straight after.
    const shape = mockSkia.Path.MakeFromSVGString('M6 40C6 10 74 10 74 40C74 70 6 70 6 40Z')!;
    canvas.clipPath(shape, ClipOp.Intersect, true);
    shape.dispose();
    canvas.save();
    canvas.rotate(12, 40, 40);
    canvas.save();
    canvas.concat(mockSkia.Matrix().translate(6, -4).scale(1.1, 0.9));
    canvas.clipRRect(mockSkia.RRectXY(box(8, 8, 70, 50), 9, 9), ClipOp.Intersect, true);
    for (let i = 0; i < 14; i++) canvas.drawRect(box(i * 6, 4, 20, 70), ink('#1E56B0', 0.4));
    canvas.restore();
    for (let i = 0; i < 9; i++) canvas.drawCircle(10 + i * 9, 50, 12, ink('#2B7A3D', 0.5));
    canvas.restoreToCount(1);
    for (let i = 0; i < 6; i++) canvas.drawLine(0, 10 + i * 9, 110, 30 + i * 7, ink('#17181A', 0.7));
  };
  const [one, many] = [whole(draw), inParts(draw)];
  expect(many.length).toBeGreaterThan(5);
  expect(same(painted(many), painted(one))).toBe(true);
  [...one, ...many].forEach((picture) => picture.dispose());
});

it('gives back what it had recorded when the drawing has to wait', () => {
  const made: SkPicture[] = [];
  const record = mockSkia.PictureRecorder.bind(mockSkia);
  mockSkia.PictureRecorder = () => {
    const recorder = record();
    const finish = recorder.finishRecordingAsPicture.bind(recorder);
    recorder.finishRecordingAsPicture = () => {
      const picture = finish();
      made.push(picture);
      return picture;
    };
    return recorder;
  };
  expect(() =>
    inParts((canvas) => {
      for (let i = 0; i < 9; i++) canvas.drawRect(box(i, i, 10, 10), ink('#B3202A'));
      throw new Error('not yet');
    }),
  ).toThrow('not yet');
  mockSkia.PictureRecorder = record;
  expect(made.length).toBeGreaterThan(0);
  expect(made.every((picture) => (picture as unknown as { ref: { isDeleted(): boolean } }).ref.isDeleted())).toBe(true);
});
