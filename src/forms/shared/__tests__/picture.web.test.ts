import { Image } from 'react-native';

import { picturedPixels } from '../picture.web';

jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/types'),
  Skia: {},
}));

const soon = () => new Promise<void>((resolve) => setImmediate(resolve));
const pixel = () => new Uint8Array(new ArrayBuffer(4));

describe('a painted picture in a browser', () => {
  const made = URL.createObjectURL;
  const gone = URL.revokeObjectURL;
  let revoked: string[];
  let settle: { loaded: () => void; failed: () => void };

  beforeEach(() => {
    revoked = [];
    URL.createObjectURL = () => 'blob:one';
    URL.revokeObjectURL = (uri: string) => void revoked.push(uri);
    jest.spyOn(Image, 'prefetch').mockImplementation(
      () =>
        new Promise<boolean>((resolve, reject) => {
          settle = { loaded: () => resolve(true), failed: () => reject(new Error('could not be loaded')) };
        }),
    );
  });

  afterEach(() => {
    URL.createObjectURL = made;
    URL.revokeObjectURL = gone;
    jest.restoreAllMocks();
  });

  it('keeps its address until the load that was begun for it is over', async () => {
    const picture = picturedPixels(pixel(), 1, 1);
    picture.free();
    await soon();
    expect(revoked).toEqual([]);
    settle.loaded();
    await soon();
    expect(revoked).toEqual(['blob:one']);
  });

  it('gives its address back at once when it was already loaded', async () => {
    const picture = picturedPixels(pixel(), 1, 1);
    settle.loaded();
    await picture.ready;
    picture.free();
    await soon();
    expect(revoked).toEqual(['blob:one']);
  });

  it('gives its address back even if the load failed', async () => {
    const picture = picturedPixels(pixel(), 1, 1);
    picture.free();
    settle.failed();
    await soon();
    expect(revoked).toEqual(['blob:one']);
  });
});
