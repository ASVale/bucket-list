import type { Picture } from '../picture';
import type * as SavedWeb from '../saved.web';
import type * as Turns from '../turns';

/** As much of a browser's database as `saved.web.ts` uses. */
function fakeDatabase() {
  const stores: Record<string, Map<string, unknown>> = {};
  const answer = (result?: unknown) => {
    const request: { result: unknown; onsuccess?: () => void } = { result };
    queueMicrotask(() => request.onsuccess?.());
    return request;
  };
  const store = (name: string) => ({
    get: (key: string) => answer(stores[name].get(key)),
    getAll: () => answer([...stores[name].values()]),
    getAllKeys: () => answer([...stores[name].keys()]),
    put: (value: unknown, key: string) => answer(void stores[name].set(key, value)),
    delete: (key: string) => answer(void stores[name].delete(key)),
    clear: () => answer(stores[name].clear()),
  });
  let broken = false;
  const database = {
    createObjectStore: (name: string) => void (stores[name] = new Map()),
    transaction: (_names?: unknown, mode?: string) => {
      // A closed database, or a private window: reading is left working so the test can look.
      if (broken && mode === 'readwrite') throw new Error('InvalidStateError');
      const work: { objectStore: typeof store; oncomplete?: () => void } = { objectStore: store };
      setImmediate(() => work.oncomplete?.());
      return work;
    },
  };
  let shut = false;
  const open = () => {
    const request: { result: typeof database; error?: Error; onupgradeneeded?: () => void; onsuccess?: () => void; onerror?: () => void } = { result: database };
    queueMicrotask(() => {
      if (shut) {
        request.error = new Error('UnknownError');
        return request.onerror?.();
      }
      request.onupgradeneeded?.();
      request.onsuccess?.();
    });
    return request;
  };
  return { open, names: () => [...(stores.pictures?.keys() ?? [])], breakWrites: (now = true) => void (broken = now), shut: (now: boolean) => void (shut = now) };
}

const world = globalThis as unknown as Record<string, unknown>;
const borrowed = ['__DEV__', 'document', 'indexedDB', 'requestIdleCallback', 'createImageBitmap', 'OffscreenCanvas', 'MessageChannel'];
const settle = async () => {
  for (let turn = 0; turn < 10; turn++) await new Promise<void>((resolve) => setImmediate(resolve));
};
const picture = (side = 10): Picture => ({ uri: 'blob:one', bytes: 4, blob: new Blob(['pixels']), width: side, height: side, free: () => {} });

describe('keeping painted pictures in a browser', () => {
  let before: Record<string, unknown>;
  let database: ReturnType<typeof fakeDatabase>;
  let quiet: (() => void)[];
  let packs: { type?: string; quality?: number; finish: (file: Blob) => void; fail: () => void }[];
  let web: typeof SavedWeb;
  /** The colour of each pixel of what is being packed, by its place in a row. */
  let colour: (x: number) => number[];

  /** One quiet moment, and everything begun in it packed. */
  const moment = async () => {
    quiet.shift()?.();
    await settle();
    packs.splice(0).forEach(({ finish }) => finish(new Blob(['packed'])));
    await settle();
  };

  beforeEach(() => {
    before = Object.fromEntries(borrowed.map((name) => [name, world[name]]));
    database = fakeDatabase();
    quiet = [];
    packs = [];
    colour = () => [200, 180, 140, 255];
    world.__DEV__ = false;
    // `turns.ts` would open one for good, and the test runner would never finish.
    world.MessageChannel = undefined;
    world.document = { scripts: [{ src: 'http://here/index-0123456789abcdef.js' }] };
    world.indexedDB = database;
    world.requestIdleCallback = (work: () => void) => quiet.push(work);
    world.createImageBitmap = async () => ({ close: () => {} });
    world.OffscreenCanvas = class {
      getContext = () => ({
        drawImage: () => {},
        getImageData: (_x: number, _y: number, width: number, height: number) => {
          // One row made and copied down: the large pictures here are millions of pixels.
          const row = Uint8ClampedArray.from({ length: width * 4 }, (_, at) => colour(at >> 2)[at % 4]);
          const data = new Uint8ClampedArray(width * height * 4);
          for (let y = 0; y < height; y++) data.set(row, y * width * 4);
          return { data };
        },
      });
      convertToBlob = ({ type, quality }: { type?: string; quality?: number }) =>
        new Promise<Blob>((resolve, reject) => packs.push({ type, quality, finish: resolve, fail: () => reject(new Error('no')) }));
    };
    jest.resetModules();
    web = jest.requireActual('../saved.web');
  });
  afterEach(() => Object.assign(world, before));

  it('saves several in each quiet moment, since a form that is always moving has few', async () => {
    const names = Array.from({ length: 20 }, (_, at) => `sheet-${at}`);
    names.forEach((name) => web.saved?.put(name, picture()));
    for (let turn = 0; turn < 3; turn++) await moment();
    expect(database.names()).toEqual(names);
  });

  it('has them packed as WebP, which Chrome does off the page’s thread', async () => {
    web.saved?.put('one', picture());
    quiet.shift()?.();
    await settle();
    expect(packs.map(({ type }) => type)).toEqual(['image/webp']);
  });

  it('packs lossy, but lossless where there is fine colour to lose', async () => {
    web.saved?.put('paper', picture());
    quiet.shift()?.();
    await settle();
    colour = (x) => (x % 2 ? [190, 30, 30, 255] : [240, 220, 120, 255]);
    packs.splice(0).forEach(({ quality, finish }) => {
      expect(quality).toBe(0.9);
      finish(new Blob(['packed']));
    });
    await settle();
    web.saved?.put('stripes', picture());
    quiet.shift()?.();
    await settle();
    expect(packs.map(({ quality }) => quality)).toEqual([1]);
  });

  it('drops the longest unseen first when they come to more than the limit, and ends under it', async () => {
    const MB = 1024 * 1024;
    let now = 1_000;
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
    const keep = async (name: string) => {
      now += 1_000;
      web.saved?.put(name, picture());
      quiet.shift()?.();
      await settle();
      packs.splice(0).forEach(({ finish }) => finish({ size: 6 * MB } as Blob));
      await settle();
    };
    for (const name of ['one', 'two', 'three']) await keep(name);
    // Shown again, so it is no longer the longest unseen.
    now += 1_000;
    (await web.saved?.find('one'))?.free();
    await moment();
    expect(database.names()).toEqual(['one', 'two', 'three']);
    await keep('four');
    // 24 MB was too many; 12 MB is left, under four fifths of 20 MB.
    expect(database.names()).toEqual(['one', 'four']);
    clock.mockRestore();
  });

  it('keeps the PNG a browser hands back when it cannot make a WebP', async () => {
    web.saved?.put('one', picture());
    quiet.shift()?.();
    await settle();
    packs[0].finish(new Blob(['pixels'], { type: 'image/png' }));
    await settle();
    expect(database.names()).toEqual(['one']);
  });

  it('saves nothing while what is on show is still being painted', async () => {
    const turns: typeof Turns = jest.requireActual('../turns');
    let painted!: () => void;
    void turns.alongside(new Promise<void>((resolve) => (painted = resolve)));
    web.saved?.put('one', picture());
    await moment();
    expect(packs).toEqual([]);
    expect(database.names()).toEqual([]);
    painted();
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    await moment();
    expect(database.names()).toEqual(['one']);
  });

  it('saves anyway when the painting never seems to end', async () => {
    const turns: typeof Turns = jest.requireActual('../turns');
    void turns.alongside(new Promise<void>(() => {}));
    let now = 1_000;
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
    web.saved?.put('one', picture());
    await moment();
    expect(database.names()).toEqual([]);
    now += 10_000;
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    await moment();
    expect(database.names()).toEqual(['one']);
    clock.mockRestore();
  });

  it('leaves a picture unsaved, without a rejection, when the database will not start a write', async () => {
    web.saved?.put('one', picture());
    await moment();
    database.breakWrites();
    web.saved?.put('two', picture());
    await moment();
    expect(database.names()).toEqual(['one']);
    // Noting when one was last shown is a write too.
    (await web.saved?.find('one'))?.free();
    await moment();
    expect(await web.saved?.find('one')).toBeNull();
  });

  it('drops the oldest waiting when too many are waiting', async () => {
    const names = Array.from({ length: 401 }, (_, at) => `sheet-${at}`);
    names.forEach((name) => web.saved?.put(name, picture()));
    while (quiet.length > 0) await moment();
    expect(database.names()).toEqual(names.slice(1));
  });

  it('takes large ones one at a time', async () => {
    web.saved?.put('one', picture(2400));
    web.saved?.put('two', picture(2400));
    await moment();
    expect(database.names()).toEqual(['one']);
    await moment();
    expect(database.names()).toEqual(['one', 'two']);
  });

  it('keeps the others when one cannot be packed', async () => {
    web.saved?.put('one', picture());
    web.saved?.put('two', picture());
    quiet.shift()?.();
    await settle();
    packs[0].fail();
    packs[1].finish(new Blob(['packed']));
    await settle();
    expect(database.names()).toEqual(['two']);
  });

  it('writes nothing back after everything has been thrown away', async () => {
    web.saved?.put('one', picture());
    quiet.shift()?.();
    await settle();
    await web.forgetSaved();
    packs.forEach(({ finish }) => finish(new Blob(['packed'])));
    await settle();
    expect(database.names()).toEqual([]);
  });

  it('says so when they could not be cleared, and clears them when asked again', async () => {
    web.saved?.put('one', picture());
    await moment();
    database.breakWrites();
    await expect(web.forgetSaved()).rejects.toThrow('InvalidStateError');
    expect(database.names()).toEqual(['one']);
    database.breakWrites(false);
    await web.forgetSaved();
    expect(database.names()).toEqual([]);
  });

  it('says so when what an earlier visit kept cannot be opened at all', async () => {
    database.shut(true);
    expect(await web.saved?.find('one')).toBeNull();
    await expect(web.forgetSaved()).rejects.toThrow('could not be cleared');
    database.shut(false);
    await expect(web.forgetSaved()).resolves.toBeUndefined();
  });

  it('has nothing to say in a build that keeps none', async () => {
    world.document = { scripts: [] };
    database.shut(true);
    await expect(web.forgetSaved()).resolves.toBeUndefined();
  });
});
