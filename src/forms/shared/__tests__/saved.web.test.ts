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
  let packs: { type?: string; finish: (file: Blob) => void; fail: () => void }[];
  let web: typeof SavedWeb;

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
    world.__DEV__ = false;
    // `turns.ts` would open one for good, and the test runner would never finish.
    world.MessageChannel = undefined;
    world.document = { scripts: [{ src: 'http://here/index-0123456789abcdef.js' }] };
    world.indexedDB = database;
    world.requestIdleCallback = (work: () => void) => quiet.push(work);
    world.createImageBitmap = async () => ({ close: () => {} });
    world.OffscreenCanvas = class {
      getContext = () => ({ drawImage: () => {} });
      convertToBlob = ({ type }: { type?: string }) =>
        new Promise<Blob>((resolve, reject) => packs.push({ type, finish: resolve, fail: () => reject(new Error('no')) }));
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
