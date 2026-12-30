/* eslint-disable @typescript-eslint/no-require-imports -- the drawing code is loaded once the engine is in */
import type { Skia as TheSkia, SkImage, SkSurface, SkTypeface } from '@shopify/react-native-skia';

import type { Place } from '@/maps/model';
import type { World } from '@/maps/world/loadWorld';

/**
 * The real CanvasKit, as a browser runs it, without a browser: what is safe to
 * dispose of, and whether everything large is.
 */
const fs = jest.requireActual<{ readFileSync(file: string): Uint8Array }>('fs');

type SkiaApi = typeof TheSkia;
interface Engine { _malloc(size: number): number; _free(at: number): void; HEAPU8: Uint8Array }
let engine: Engine;
let mockSkia: SkiaApi;
/** Large blocks taken from CanvasKit's memory by hand and not given back. */
const taken = new Map<number, number>();
const surfaces: SkSurface[] = [];
const images: SkImage[] = [];

jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/types'),
  get Skia() {
    return mockSkia;
  },
}));
jest.mock('react-native/Libraries/Utilities/Platform', () => {
  const Platform = { OS: 'web', select: (of: Record<string, unknown>) => of.web ?? of.default };
  return { __esModule: true, default: Platform, ...Platform };
});

// Its projections come as a kind of module jest does not read.
jest.mock('@/maps/world/shapes', () => ({
  textureOutlines: () => ({ shapes: new Map(), land: 'M0 0H100V50H0Z', borders: 'M50 0V50', graticule: 'M0 25H100' }),
}));

const freed = (one: unknown) => (one as { ref: { isDeleted(): boolean } }).ref.isDeleted();
const colourAt = (image: SkImage) => Array.from(image.readPixels()!.slice(0, 4));

beforeAll(async () => {
  const start = jest.requireActual<(options: object) => Promise<Engine>>('canvaskit-wasm/bin/full/canvaskit');
  engine = await start({ wasmBinary: fs.readFileSync('node_modules/canvaskit-wasm/bin/full/canvaskit.wasm') });
  const { _malloc: malloc, _free: free } = engine;
  engine._malloc = (size) => {
    const at = malloc(size);
    if (size > 100_000) taken.set(at, size);
    return at;
  };
  engine._free = (at) => {
    taken.delete(at);
    free(at);
  };
  mockSkia = jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/web').JsiSkApi(engine);
  const make = mockSkia.Surface.Make.bind(mockSkia.Surface);
  mockSkia.Surface.Make = (width, height) => {
    const surface = make(width, height)!;
    const snapshot = surface.makeImageSnapshot.bind(surface);
    surface.makeImageSnapshot = () => {
      const image = snapshot();
      images.push(image);
      return image;
    };
    surfaces.push(surface);
    return surface;
  };
}, 60_000);

beforeEach(() => {
  taken.clear();
  surfaces.length = 0;
  images.length = 0;
});

const red = () => {
  const surface = mockSkia.Surface.Make(256, 256)!;
  surface.getCanvas().drawColor(mockSkia.Color('#FF0000'));
  surface.flush();
  return surface;
};

it('a snapshot outlives its surface', () => {
  const surface = red();
  const [at] = taken.keys();
  const image = surface.makeImageSnapshot();
  surface.dispose();
  // The same memory, handed to somebody else and written over.
  const next = engine._malloc(256 * 256 * 4);
  expect(next).toBe(at);
  engine.HEAPU8.fill(7, next, next + 256 * 256 * 4);
  engine._free(next);
  expect(colourAt(image)).toEqual([255, 0, 0, 255]);
  image.dispose();
});

it('a picture outlives our hold on the image in it, and a freed image is refused, not read', () => {
  const surface = red();
  const image = surface.makeImageSnapshot();
  surface.dispose();
  const recorder = mockSkia.PictureRecorder();
  recorder.beginRecording().drawImage(image, 0, 0);
  const picture = recorder.finishRecordingAsPicture();
  recorder.dispose();
  image.dispose();
  image.dispose();
  const page = mockSkia.Surface.Make(256, 256)!;
  page.getCanvas().drawPicture(picture);
  page.flush();
  expect(colourAt(page.makeImageSnapshot())).toEqual([255, 0, 0, 255]);
  expect(() => image.width()).toThrow(/deleted object/);
});

it('the departure board’s atlas leaves nothing behind but its image', () => {
  const { buildAtlas } = require('../../departure-board/flaps/atlas') as typeof import('../../departure-board/flaps/atlas');
  const { boardMetrics } = require('../../departure-board/metrics') as typeof import('../../departure-board/metrics');
  const file = fs.readFileSync('node_modules/@expo-google-fonts/space-mono/700Bold/SpaceMono_700Bold.ttf');
  const face = mockSkia.Typeface.MakeFreeTypeFaceFromData(mockSkia.Data.fromBytes(new Uint8Array(file))) as SkTypeface;
  const { name, status } = boardMetrics(393, 852, { top: 0, bottom: 0 });
  const atlas = buildAtlas(face, name, status, 1)!;
  expect(atlas.image.width() * atlas.image.height() * 4).toBeGreaterThan(8_000_000);
  expect(surfaces.map(freed)).toEqual([true]);
  expect([...taken.values()]).toEqual([]);
  atlas.image.dispose();
}, 30_000);

it('the globe’s pictures leave nothing behind but themselves', () => {
  const { disposePictures, drawChosen, drawPictures } = require('@/maps/canvas/globeTextures') as typeof import('@/maps/canvas/globeTextures');
  const world = { shapes: [] } as unknown as World;
  const dots = [{ at: [0, 0], item: { id: 'mt', status: 'done' } }] as unknown as Place[];
  const pictures = drawPictures(world, new Map(), dots, null)!;
  const chosen = drawChosen(world, new Map(), dots, 'mt')!;
  expect(surfaces.map(freed)).toEqual([true, true, true]);
  expect([...taken.values()]).toEqual([]);
  expect(images.map(freed)).toEqual([false, false, false]);
  disposePictures(pictures);
  chosen.dispose();
  expect(images.map(freed)).toEqual([true, true, true]);
}, 30_000);
