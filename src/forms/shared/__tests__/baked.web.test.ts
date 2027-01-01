import type * as BakedWeb from '../baked.web';

jest.mock('react-native', () => ({ Image: { prefetch: () => Promise.resolve(true) } }));

/** A pack as `scripts/bake/bake.mjs` writes one. */
function packOf(sheets: Record<string, string>): Uint8Array {
  const files = Object.values(sheets).map((text) => new TextEncoder().encode(text));
  const head = new TextEncoder().encode(JSON.stringify(Object.keys(sheets).map((name, at) => [name, files[at].length, 20, 10])));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, head.length, true);
  return Uint8Array.from([size, head, ...files].flatMap((part) => [...part]));
}

const world = globalThis as unknown as Record<string, unknown>;
const borrowed = ['window', '__baked', 'fetch'];

describe('artwork painted when the app was built', () => {
  let before: Record<string, unknown>;
  let baked: NonNullable<typeof BakedWeb.baked>;
  let asked: string[];
  /** Hand the browser some of the pack, or say that there is no more. */
  let send: (some?: Uint8Array) => void;
  let shown: Blob[];

  beforeEach(() => {
    before = Object.fromEntries(borrowed.map((name) => [name, world[name]]));
    asked = [];
    shown = [];
    const arrived: (Uint8Array | undefined)[] = [];
    let wake = () => {};
    send = (some) => {
      arrived.push(some);
      wake();
    };
    const read = async () => {
      while (arrived.length === 0) await new Promise<void>((resolve) => (wake = resolve));
      const value = arrived.shift();
      return { done: !value, value };
    };
    world.window = { innerWidth: 393, innerHeight: 852 };
    world.__baked = { hob: { 393: 'hob-393.aa.bin' } };
    world.fetch = async (url: string) => {
      asked.push(url);
      return { ok: true, status: 200, body: { getReader: () => ({ read }) } };
    };
    jest.spyOn(URL, 'createObjectURL').mockImplementation((file) => `blob:${shown.push(file as Blob)}`);
    jest.isolateModules(() => {
      baked = jest.requireActual<typeof BakedWeb>('../baked.web').baked!;
    });
  });
  afterEach(() => {
    send();
    jest.restoreAllMocks();
    borrowed.forEach((name) => (world[name] = before[name]));
  });

  it('hands over each sheet as soon as it is in, and fetches a pack once', async () => {
    const pack = packOf({ 'hob/pan@2': 'the pan', 'hob/lid@2': 'the lid' });
    baked.fetchFor('hob');
    const [pan, lid] = [baked.find('hob/pan@2'), baked.find('hob/lid@2')];
    send(pack.slice(0, 3));
    send(pack.slice(3, -2));
    expect(await pan).toMatchObject({ uri: 'blob:1', bytes: 800 });
    expect(shown[0].size).toBe('the pan'.length);
    send(pack.slice(-2));
    expect(await lid).toMatchObject({ uri: 'blob:2' });
    expect(await baked.find('hob/jar@2')).toBeNull();
    // Never by the sheet's own name, which would say what is on the list.
    expect(asked).toEqual(['/baked/hob-393.aa.bin']);
  });

  it('leaves to be painted whatever did not come', async () => {
    const pan = baked.find('hob/pan@2');
    const lid = baked.find('hob/lid@2');
    send(packOf({ 'hob/pan@2': 'the pan', 'hob/lid@2': 'the lid' }).slice(0, -1));
    send();
    expect(await pan).not.toBeNull();
    expect(await lid).toBeNull();
  });

  it('has the finer picture of a sheet for a screen with fewer pixels, and never a coarser one', async () => {
    send(packOf({ 'hob/pan@2.5': 'fine', 'hob/lid@3': 'finer', 'hob/jar@1.5': 'coarse' }));
    expect(await baked.find('hob/pan@2')).toMatchObject({ uri: 'blob:1' });
    expect(await baked.find('hob/lid@2')).toMatchObject({ uri: 'blob:2' });
    expect(await baked.find('hob/jar@2')).toBeNull();
  });

  it('looks in the packs of a phone drawn in a larger window, for as long as it is there', async () => {
    world.window = { innerWidth: 1280, innerHeight: 800 };
    const stop = baked.forPicker(393);
    const pan = baked.find('hob/pan@2');
    send(packOf({ 'hob/pan@2': 'the pan' }));
    expect(await pan).toMatchObject({ uri: 'blob:1' });
    stop();
    expect(await baked.find('hob/pan@2')).toBeNull();
    expect(asked).toEqual(['/baked/hob-393.aa.bin']);
  });

  it('asks for nothing in a build that was not baked, or at a width that was not', async () => {
    world.window = { innerWidth: 1024, innerHeight: 768 };
    expect(await baked.find('hob/pan@2')).toBeNull();
    world.__baked = undefined;
    expect(await baked.find('hob/pan@2')).toBeNull();
    expect(asked).toEqual([]);
  });
});
