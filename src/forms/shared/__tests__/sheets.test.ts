import type { Skia as TheSkia, SkCanvas, SkImage, SkSurface } from '@shopify/react-native-skia';

import type * as NoiseTile from '../noiseTile';
import type * as Sheets from '../sheets';
import type * as Turns from '../turns';
import { bitmapHeader } from '../picture.web';

/** The real CanvasKit, as in `skiaMemory.test.ts`: what is painted, when, and what is given back. */
const fs = jest.requireActual<{ readFileSync(file: string): Uint8Array }>('fs');
let mockSkia: typeof TheSkia;
const surfaces: SkSurface[] = [];
const snapshots: SkImage[] = [];
const mockPictures: { pixels: Uint8Array; freed: boolean }[] = [];
let mockBytes = 0;

jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/types'),
  get Skia() {
    return mockSkia;
  },
}));
jest.mock('../picture', () => ({
  toPicture: (image: SkImage) => {
    const picture = { pixels: Uint8Array.from(image.readPixels() as Uint8Array), freed: false };
    mockPictures.push(picture);
    return {
      uri: `picture-${mockPictures.length}`,
      bytes: mockBytes || picture.pixels.length,
      free: () => {
        picture.freed = true;
      },
    };
  },
}));

const freed = (one: unknown) => (one as { ref: { isDeleted(): boolean } }).ref.isDeleted();
let sheets: typeof Sheets;
let turns: typeof Turns;
let noiseTile: typeof NoiseTile;

beforeAll(async () => {
  const start = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  const engine = await start({ wasmBinary: fs.readFileSync('node_modules/canvaskit-wasm/bin/full/canvaskit.wasm') });
  mockSkia = jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/web').JsiSkApi(engine);
  const make = mockSkia.Surface.Make.bind(mockSkia.Surface);
  mockSkia.Surface.Make = (width, height) => {
    const surface = make(width, height)!;
    const snapshot = surface.makeImageSnapshot.bind(surface);
    surface.makeImageSnapshot = () => {
      const image = snapshot();
      snapshots.push(image);
      return image;
    };
    surfaces.push(surface);
    return surface;
  };
}, 60_000);

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers();
  mockBytes = 0;
  [surfaces, snapshots, mockPictures].forEach((list) => (list.length = 0));
  /* eslint-disable @typescript-eslint/no-require-imports -- a fresh queue and fresh tiles for each */
  sheets = require('../sheets');
  turns = require('../turns');
  noiseTile = require('../noiseTile');
  /* eslint-enable @typescript-eslint/no-require-imports */
});
afterEach(() => jest.useRealTimers());

const [W, H] = [300, 210];
const grain = { freqX: 0.4, freqY: 0.4, octaves: 2, seed: 5 };

function scene(canvas: SkCanvas, curved = true) {
  const all = mockSkia.XYWHRect(0, 0, W, H);
  const fill = mockSkia.Paint();
  fill.setShader(mockSkia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: W, y: H }, ['#C9E2D8', '#A03020'].map((c) => mockSkia.Color(c)), null, 0));
  canvas.drawRect(all, fill);
  const rough = mockSkia.Paint();
  rough.setShader(noiseTile.grainShader(grain, noiseTile.densityOf(canvas)));
  rough.setAlphaf(0.5);
  canvas.drawRect(all, rough);
  const soft = mockSkia.Paint();
  soft.setAntiAlias(true);
  soft.setColor(mockSkia.Color('#102030'));
  soft.setMaskFilter(mockSkia.MaskFilter.MakeBlur(0, 6, true));
  canvas.drawCircle(150, 105, 70, soft);
  if (!curved) return;
  const line = mockSkia.Paint();
  line.setAntiAlias(true);
  line.setStyle(1);
  line.setStrokeWidth(3.3);
  canvas.drawPath(mockSkia.Path.MakeFromSVGString('M10 7.3 C90 200 200 -40 290 203')!, line);
}

const paintAll = () => jest.runAllTimers();

it.each([
  ['to within a shade', false],
  ['but for the smoothing along a curve', true],
])('comes out the same %s a few rows at a time as all at once', (_, curved) => {
  const draw = (canvas: SkCanvas) => scene(canvas, curved);
  const sheet = sheets.sheetOf('scene', W, H, draw, { density: 2 });
  sheet.hold();
  paintAll();
  const [picture] = mockPictures;

  const whole = mockSkia.Surface.Make(W * 2, H * 2)!;
  whole.getCanvas().scale(2, 2);
  draw(whole.getCanvas());
  whole.flush();
  const expected = whole.makeImageSnapshot().readPixels() as Uint8Array;
  expect(picture.pixels.length).toBe(expected.length);
  const off = Array.from(expected, (value, at) => Math.abs(value - picture.pixels[at]));
  if (!curved) return expect(Math.max(...new Set(off))).toBeLessThanOrEqual(1);
  // Skia smooths a curve's edge in one of two ways, and picks by the room it has.
  expect(off.filter((by) => by > 0).length).toBeLessThan(off.length * 0.01);
  expect(Math.max(...new Set(off))).toBeLessThan(32);
});

it('lays grain whose edges meet', () => {
  const read = () => {
    const surface = mockSkia.Surface.Make(1100, 1100)!;
    const paint = mockSkia.Paint();
    paint.setShader(noiseTile.grainShader({ ...grain, seed: 0 }, 1));
    surface.getCanvas().drawRect(mockSkia.XYWHRect(0, 0, 1100, 1100), paint);
    surface.flush();
    return surface.makeImageSnapshot().readPixels() as Uint8Array;
  };
  let pixels: Uint8Array | undefined;
  try {
    read();
  } catch (wanted) {
    while (!(wanted as NoiseTile.GrainWanted).step());
    pixels = read();
  }
  const at = (x: number, y: number) => pixels![(y * 1100 + x) * 4];
  /** How much it changes, on average, from one row or column to the next. */
  const change = (from: number, down: boolean) => {
    let sum = 0;
    for (let i = 0; i < 1000; i++) sum += Math.abs(down ? at(i, from) - at(i, from + 1) : at(from, i) - at(from + 1, i));
    return sum / 1000;
  };
  expect([at(3, 9), at(500, 40)]).toEqual([at(3 + 512, 9 + 512), at(500 + 512, 40 + 512)]);
  for (const down of [true, false]) {
    const usual = [100, 200, 300, 400].map((from) => change(from, down));
    expect(change(511, down)).toBeGreaterThan(Math.min(...usual) * 0.7);
    expect(change(511, down)).toBeLessThan(Math.max(...usual) * 1.3);
  }
});

it('makes each kind of grain once, whatever its seed', () => {
  const noise = jest.spyOn(mockSkia.Shader, 'MakeFractalNoise');
  sheets.sheetOf('one', W, H, scene, { density: 2 }).hold();
  paintAll();
  const once = noise.mock.calls.length;
  sheets.sheetOf('two', W, H - 1, scene, { density: 2 }).hold();
  paintAll();
  expect(mockPictures).toHaveLength(2);
  expect(once).toBeGreaterThan(0);
  expect(noise.mock.calls.length).toBe(once);
  noise.mockRestore();
});

it('gives the page a turn between batches, and starts with what matters most', () => {
  const clock = jest.spyOn(performance, 'now');
  let time = 0;
  clock.mockImplementation(() => time);
  const done: string[] = [];
  const job = (name: string, rank: number, steps: number): Turns.Job => ({
    rank,
    step: () => {
      time += 10;
      done.push(name);
      return --steps === 0;
    },
  });
  turns.enqueue(job('shadow', 2, 1));
  turns.enqueue(job('ticket', 1, 1));
  turns.enqueue(job('sign', 0, 3));
  expect(done).toEqual([]);
  jest.runOnlyPendingTimers();
  expect(done).toEqual(['sign', 'sign']);
  jest.runOnlyPendingTimers();
  expect(done).toEqual(['sign', 'sign', 'sign', 'ticket']);
  jest.runOnlyPendingTimers();
  expect(done).toEqual(['sign', 'sign', 'sign', 'ticket', 'shadow']);
  expect(jest.getTimerCount()).toBe(0);
  clock.mockRestore();
});

it('gives back everything it painted with, and draws on nothing afterwards', () => {
  const sheet = sheets.sheetOf('scene', W, H, scene);
  const heard = jest.fn();
  sheet.listen(heard);
  sheet.hold();
  paintAll();
  expect(sheet.uri).toBe('picture-1');
  expect(heard).toHaveBeenCalledTimes(1);
  expect(surfaces.length).toBeGreaterThan(1);
  expect(surfaces.every(freed)).toBe(true);
  // Only the grain is kept.
  expect(snapshots.filter((image) => !freed(image))).toHaveLength(1);
  const before = surfaces.length;
  sheet.hold();
  paintAll();
  expect(surfaces).toHaveLength(before);
});

it('does not paint what nobody waits for any more', () => {
  const draw = jest.fn();
  sheets.sheetOf('gone', 20, 20, draw).hold()();
  paintAll();
  expect(draw).not.toHaveBeenCalled();
  const again = sheets.sheetOf('gone', 20, 20, draw);
  again.hold();
  paintAll();
  expect(again.uri).toBe('picture-1');
});

it('paints one that is wanted sooner after all ahead of the rest', () => {
  const order: string[] = [];
  const make = (key: string) => sheets.sheetOf(key, 20, 20, () => void order.push(key));
  sheets.paintAhead([make('a'), make('b')]);
  make('b').hold(1);
  paintAll();
  expect(order).toEqual(['b', 'a']);
});

it('drops everything for one that has just been picked up, even half way through another', () => {
  const clock = jest.spyOn(performance, 'now');
  let time = 0;
  // Every look at the clock takes long enough for a turn to be over after one step.
  clock.mockImplementation(() => (time += 8));
  const order: string[] = [];
  const make = (key: string, rank: number) => {
    const sheet = sheets.sheetOf(key, 400, 400, () => {}, { rank });
    sheet.listen(() => order.push(key));
    return sheet;
  };
  make('backdrop', 0).hold();
  const tool = make('tool', 1);
  tool.hold();
  jest.runOnlyPendingTimers();
  jest.runOnlyPendingTimers();
  expect(order).toEqual([]);
  const letGo = sheets.paintFirst([tool]);
  paintAll();
  expect(order).toEqual(['tool', 'backdrop']);
  letGo();
  expect(tool.uri).not.toBe('');
  clock.mockRestore();
});

it('throws away the longest unused when there are too many, never one on show', () => {
  mockBytes = sheets.ROOM / 2;
  const make = (key: string) => sheets.sheetOf(key, 20, 20, () => {});
  make('shown').hold();
  paintAll();
  const letGo = make('unused').hold();
  paintAll();
  letGo();
  make('third').hold();
  paintAll();
  expect(mockPictures.map((picture) => picture.freed)).toEqual([false, true, false]);
  expect(make('shown').uri).toBe('picture-1');
  expect(make('unused').uri).toBe('');
});

it('carries on when a drawing fails, and gives its surface back', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  sheets.sheetOf('broken', 20, 20, () => {
    throw new Error('no');
  }).hold();
  const fine = sheets.sheetOf('fine', 20, 20, () => {});
  fine.hold();
  paintAll();
  expect(fine.uri).toBe('picture-1');
  expect(surfaces.every(freed)).toBe(true);
  warn.mockRestore();
});

it('writes a header that says how the pixels lie', () => {
  const view = new DataView(bitmapHeader(30, 20).buffer);
  expect(String.fromCharCode(view.getUint8(0), view.getUint8(1))).toBe('BM');
  expect(view.getUint32(2, true)).toBe(122 + 30 * 20 * 4);
  expect(view.getUint32(10, true)).toBe(122);
  expect([view.getInt32(18, true), view.getInt32(22, true)]).toEqual([30, -20]);
  expect([54, 58, 62, 66].map((at) => view.getUint32(at, true))).toEqual([0xff, 0xff00, 0xff0000, 0xff000000]);
});
