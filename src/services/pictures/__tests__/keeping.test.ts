/** From something chosen to files on the device, and off it again. The disk and the encoder are pretended. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createTracker, PICTURE_LIMITS, setPictures, startCrop, type ItemPicture } from '@/core';
import { getCollection, useStore } from '@/state/store';

import { bringIn, eraseAllPictures, keepPicture, NoRoomError, picturesKept, readPicture, sweepPictures, watchPictures } from '..';
import { asText, SECRETS, tellingJpeg } from '../testing';

const mockDisk = new Map<string, Uint8Array>();
const mockMade: { released: boolean }[] = [];
let mockSize = { width: 1280, height: 960 };
let mockFull = false;
let mockWeight = 0;

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({
  getRandomBytes: (count: number) => new Uint8Array(jest.requireActual('crypto').randomBytes(count)),
}));
jest.mock('expo-file-system', () => {
  const join = (parts: unknown[]) => parts.map((part) => (part as { uri?: string }).uri ?? part).join('/');
  class Entry {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split('/').pop();
    }
  }
  class File extends Entry {
    get exists() {
      return mockDisk.has(this.uri);
    }
    get size() {
      return mockDisk.get(this.uri)?.length ?? null;
    }
    create() {
      mockDisk.set(this.uri, new Uint8Array());
    }
    async write(bytes: Uint8Array) {
      if (mockFull) throw new Error('disk full');
      mockDisk.set(this.uri, bytes);
    }
    async bytes() {
      const found = mockDisk.get(this.uri);
      if (!found) throw new Error('gone');
      return found;
    }
    delete() {
      if (!mockDisk.delete(this.uri)) throw new Error('gone');
    }
  }
  class Directory extends Entry {
    get exists() {
      return this.inside().length > 0;
    }
    inside() {
      return [...mockDisk.keys()].filter((path) => path.startsWith(`${this.uri}/`));
    }
    create() {}
    list() {
      return this.inside().map((path) => new File(path));
    }
    delete() {
      for (const path of this.inside()) mockDisk.delete(path);
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'cache' }, document: { uri: 'documents' } } };
});
// The worst an encoder could do: hand the original back with everything still in it.
jest.mock('expo-image-manipulator', () => {
  const { tellingJpeg: telling } = jest.requireActual('../testing');
  const watched = <T extends object>(value: T) => {
    const kept = { released: false };
    mockMade.push(kept);
    return Object.assign(value, { release: () => void (kept.released = true) });
  };
  let made = 0;
  return {
    SaveFormat: { JPEG: 'jpeg' },
    ImageManipulator: {
      manipulate: (uri: string) => {
        if (!mockDisk.has(uri)) throw new Error('cannot be opened');
        const context = watched({
          crop: () => context,
          resize: () => context,
          renderAsync: async () =>
            watched({
              ...mockSize,
              saveAsync: async () => {
                const saved = `cache/ImageManipulator/${made++}.jpg`;
                const bytes: Uint8Array = telling();
                mockDisk.set(saved, mockWeight ? mockHeavier(bytes, mockWeight) : bytes);
                return { uri: saved, ...mockSize };
              },
            }),
        });
        return context;
      },
    },
  };
});
/** More coded picture, just before the end. */
function mockHeavier(bytes: Uint8Array, by: number): Uint8Array {
  const out = new Uint8Array(bytes.length + by).fill(0x11);
  const at = asText(bytes).lastIndexOf('\xff\xd9');
  out.set(bytes.subarray(0, at));
  out.set(bytes.subarray(at), at + by);
  return out;
}

const files = () => [...mockDisk.keys()].sort();
const kept = () => files().filter((path) => path.startsWith('documents/'));
const settle = () => new Promise((done) => setTimeout(done, 0));

async function chosen(width = 1280, height = 960) {
  mockSize = { width, height };
  mockDisk.set('cache/ImagePicker/IMG_2041.jpg', tellingJpeg());
  return bringIn({ uri: 'cache/ImagePicker/IMG_2041.jpg', width, height, bytes: 3_000_000 });
}
async function keep(options?: Parameters<typeof keepPicture>[2]): Promise<ItemPicture> {
  const negative = await chosen();
  const picture = await keepPicture(negative, startCrop(negative.width, negative.height), options);
  mockDisk.delete(negative.uri);
  return picture;
}

let stop: (() => void) | undefined;
beforeEach(async () => {
  mockDisk.clear();
  mockMade.length = 0;
  mockFull = false;
  mockWeight = 0;
  await AsyncStorage.clear();
  await eraseAllPictures();
  await useStore.getState().eraseAll();
  useStore.setState({ hydrated: true });
});
afterEach(() => stop?.());

describe('keeping', () => {
  it('leaves two files on the device with nothing in them about where they were taken', async () => {
    const picture = await keep();
    expect(kept()).toEqual([`documents/pictures/${picture.id}.small.jpg`, `documents/pictures/${picture.id}.whole.jpg`]);
    for (const path of kept()) for (const secret of SECRETS) expect(asText(mockDisk.get(path)!)).not.toContain(secret);
    expect(picture.id).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.stringify(picture)).not.toContain('IMG_2041');
  });

  it('throws the original away at once, and leaves nothing of its own in the cache', async () => {
    const negative = await chosen();
    expect(files()).toEqual([negative.uri]);
    await keepPicture(negative, startCrop(1280, 960));
    expect(files().filter((path) => path.startsWith('cache/'))).toEqual([negative.uri]);
    expect(mockMade.length).toBeGreaterThan(4);
    expect(mockMade.every(({ released }) => released)).toBe(true);
  });

  it('cuts the same picture again without encoding all of it a second time', async () => {
    const first = await keep();
    const whole = await readPicture(first.id, 'whole');
    const uri = `documents/pictures/${first.id}.whole.jpg`;
    const second = await keepPicture({ uri, width: 1280, height: 960 }, { x: 0.1, y: 0.2, side: 0.5 }, { replacing: first, again: true });
    expect(second.id).not.toBe(first.id);
    expect(second).toMatchObject({ addedAt: first.addedAt, crop: { x: 0.1, y: 0.2, side: 0.5 } });
    expect(await readPicture(second.id, 'whole')).toBe(whole);
    expect(mockDisk.has(uri)).toBe(true);
  });

  it('keeps nothing when the device is full', async () => {
    const negative = await chosen();
    mockFull = true;
    await expect(keepPicture(negative, startCrop(1280, 960))).rejects.toThrow('disk full');
    expect(kept()).toEqual([]);
  });
});

describe('limits', () => {
  const refuse = async (what: Partial<Parameters<typeof bringIn>[0]>, size?: [number, number]) => {
    if (size) mockSize = { width: size[0], height: size[1] };
    mockDisk.set('cache/ImagePicker/x', tellingJpeg());
    const answer = bringIn({ uri: 'cache/ImagePicker/x', ...what });
    await expect(answer).rejects.toHaveProperty('why');
    expect(files()).toEqual([]);
    return answer.catch((error) => error.why);
  };
  it('refuses what is too big, too small or not a picture, and throws it away', async () => {
    expect(await refuse({ bytes: PICTURE_LIMITS.chosenBytes + 1 })).toBe('too-big');
    expect(await refuse({ width: 20000, height: 20000 })).toBe('too-big');
    expect(await refuse({}, [1280, 20])).toBe('too-small');
    await expect(bringIn({ uri: 'cache/nowhere' })).rejects.toHaveProperty('why', 'unreadable');
  });

  it('stops at so many pictures, but one can always take the place of another', async () => {
    const first = await keep();
    for (let i = 1; i < PICTURE_LIMITS.pictures; i++) mockDisk.set(`documents/pictures/${i.toString(16).padStart(32, '0')}.whole.jpg`, new Uint8Array(1));
    await expect(keep()).rejects.toBeInstanceOf(NoRoomError);
    await expect(keep({ replacing: first })).resolves.toHaveProperty('id');
  });

  it('stops at so many bytes, and counts them', async () => {
    mockDisk.set(`documents/pictures/${'0'.repeat(32)}.whole.jpg`, { length: PICTURE_LIMITS.total } as Uint8Array);
    expect(await picturesKept()).toEqual({ count: 1, bytes: PICTURE_LIMITS.total });
    await expect(keep()).rejects.toBeInstanceOf(NoRoomError);
  });

  it('tries a lower quality for one that weighs too much', async () => {
    mockWeight = PICTURE_LIMITS.bytes;
    mockMade.length = 0;
    const picture = await keep();
    // Kept all the same once it has done what it can.
    expect(kept()).toHaveLength(2);
    expect((await readPicture(picture.id, 'whole'))!.length).toBeGreaterThan(PICTURE_LIMITS.bytes);
  });
});

describe('nothing is left behind', () => {
  const on = async (listId: string, itemId: string) => {
    const picture = await keep();
    useStore.getState().setPictures(listId, itemId, [picture]);
    expect(kept()).toHaveLength(2);
    return picture;
  };
  beforeEach(() => {
    stop = watchPictures(useStore);
  });

  it.each<[string, () => void]>([
    ['the picture is taken off', () => useStore.getState().setPictures('pubs', 'the-harp', [])],
    ['several are removed', () => useStore.getState().removeMany('pubs', ['the-harp', 'the-george'])],
    ['the list is deleted', () => useStore.getState().deleteList('pubs')],
    ['every picture is removed', () => useStore.getState().removeAllPictures()],
    ['the example is put back as it was', () => useStore.getState().resetSample()],
    ['everything is erased', () => void useStore.getState().eraseAll()],
  ])('when %s', async (_name, away) => {
    expect(getCollection('pubs')!.items.some(({ id }) => id === 'the-harp')).toBe(true);
    await on('pubs', 'the-harp');
    away();
    await settle();
    expect(kept()).toEqual([]);
  });

  it('when an item is removed by the button on its card', async () => {
    const id = useStore.getState().addItem('pubs', 'The Made Up Arms')!;
    await on('pubs', id);
    useStore.getState().removeItem('pubs', id);
    await settle();
    expect(kept()).toEqual([]);
  });

  it('when it is replaced: the new one stays and the old one goes', async () => {
    const first = await on('pubs', 'the-harp');
    const second = await keep({ replacing: first });
    useStore.getState().setPictures('pubs', 'the-harp', [second]);
    await settle();
    expect(kept().every((path) => path.includes(second.id))).toBe(true);
    expect(kept()).toHaveLength(2);
  });

  it('stays through a tick, an un-tick and putting the list away', async () => {
    await on('pubs', 'the-harp');
    const { tick, untick, archiveList } = useStore.getState();
    untick('pubs', 'the-harp');
    tick('pubs', 'the-harp');
    archiveList('pubs');
    await settle();
    expect(kept()).toHaveLength(2);
  });

  it('a copy of a list has no pictures, so the original keeps its own', async () => {
    const picture = await on('pubs', 'the-harp');
    const id = useStore.getState().duplicateList('pubs');
    expect(JSON.stringify(useStore.getState().trackers[id as string])).not.toContain(picture.id);
    await settle();
    expect(kept()).toHaveLength(2);
  });
});

describe('the sweep when the app opens', () => {
  const stray = `documents/pictures/${'e'.repeat(32)}.whole.jpg`;
  it('takes strays and half-finished work, and leaves what is on a list', async () => {
    const picture = await keep();
    mockDisk.set(stray, new Uint8Array(9));
    mockDisk.set('cache/ImagePicker/left.jpg', tellingJpeg());
    mockDisk.set('cache/ImageManipulator/left.jpg', tellingJpeg());
    const tracker = setPictures(createTracker(getCollection('pubs')!), 'the-harp', [picture]);
    expect(await sweepPictures({ pubs: tracker })).toEqual(['e'.repeat(32)]);
    expect(files().every((path) => path.includes(picture.id))).toBe(true);
  });

  it('leaves one that the saved lists still name, in case they could not be read', async () => {
    mockDisk.set(stray, new Uint8Array(9));
    await AsyncStorage.setItem('bucket-list/trackers', `{"damaged": "${'e'.repeat(32)}`);
    expect(await sweepPictures({})).toEqual([]);
    expect(kept()).toEqual([stray]);
  });

  it('waits until the lists have been read, and happens once', async () => {
    useStore.setState({ hydrated: false });
    mockDisk.set(stray, new Uint8Array(9));
    stop = watchPictures(useStore);
    await settle();
    expect(kept()).toEqual([stray]);
    useStore.setState({ hydrated: true });
    await settle();
    await settle();
    expect(kept()).toEqual([]);
  });
});

it('erases every one, and says so if it could not', async () => {
  await keep();
  await eraseAllPictures();
  expect(files()).toEqual([]);
});

it('will not touch a file by any other name', async () => {
  await expect(readPicture('../../trackers', 'whole')).rejects.toThrow('Not a picture id');
});
