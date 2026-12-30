import {
  asExample, claim, createTracker, cropPixels, fitCrop, isPictureId, moveCrop, ownProgress, pictureFile, picturesDropped, picturesIn, picturesOf,
  PICTURE_LIMITS, setPictureOffered, setPictures, startAgain, startCrop, tick, TIGHTEST, toViews, untick, withoutPictures, zoomCrop,
  type Collection, type ItemPicture,
} from '..';

const list: Collection = {
  id: 'l', title: 'L', kind: 'queue', formId: 'plain', ranked: true,
  wording: { done: 'done', todo: 'to do', noun: 'thing' },
  items: ['a', 'b', 'c'].map((id) => ({ id, title: id })),
};
const at = new Date('2026-12-29T12:00:00.000Z');
const picture = (letter: string, over: Partial<ItemPicture> = {}): ItemPicture => ({
  id: letter.repeat(32), width: 1280, height: 960, crop: { x: 0.125, y: 0, side: 1 }, addedAt: at.toISOString(), ...over,
});
const view = (tracker: ReturnType<typeof createTracker>, id: string) => toViews(list, tracker).find((item) => item.id === id)!;

describe('a picture on an item', () => {
  it('shows on the item, done or not, as the very object that is stored', () => {
    const one = picture('a');
    const tracker = setPictures(createTracker(list), 'a', [one]);
    expect(view(tracker, 'a')).toMatchObject({ status: 'todo' });
    expect(view(tracker, 'a').picture).toBe(tracker.entries.a!.pictures![0]);
    const done = tick(tracker, 'a', at);
    expect(view(done, 'a').picture).toBe(tracker.entries.a!.pictures![0]);
  });

  it('belongs to the item and not to its tick', () => {
    const ticked = tick(setPictureOffered(setPictures(createTracker(list), 'a', [picture('a')]), 'a'), 'a', at);
    const back = untick(ticked, 'a');
    expect(back.entries.a).toMatchObject({ status: 'todo', pictureOffered: true });
    expect(picturesOf(back.entries.a)).toHaveLength(1);
    const checklist = { ...list, kind: 'checklist' as const };
    const again = startAgain(ticked, checklist, at);
    expect(again.entries.a).toMatchObject({ status: 'todo', pictures: [picture('a')] });
  });

  it('keeps one for now, and none that are damaged', () => {
    const bad = [
      { ...picture('a'), id: '../../secret' }, { ...picture('a'), width: 0 }, { ...picture('a'), height: 99999 },
      { ...picture('a'), crop: { x: 2, y: 0, side: 1 } }, { ...picture('a'), crop: undefined }, null, 'x',
    ] as unknown as ItemPicture[];
    const tracker = setPictures(createTracker(list), 'a', [...bad, picture('b'), picture('c')]);
    expect(tracker.entries.a!.pictures!.map(({ id }) => id)).toEqual(['b'.repeat(32)]);
    expect(picturesOf({ itemId: 'a', status: 'todo', pictures: bad })).toEqual([]);
    expect(picturesOf({ itemId: 'a', status: 'todo', pictures: 'x' as never })).toEqual([]);
  });

  it('comes off again, and changes nothing when there was none', () => {
    const start = createTracker(list);
    expect(setPictures(start, 'a', [])).toBe(start);
    const off = setPictures(setPictures(start, 'a', [picture('a')]), 'a', []);
    expect(off.entries.a).toEqual({ itemId: 'a', status: 'todo' });
    const everything = withoutPictures({ l: setPictures(tick(start, 'a', at), 'a', [picture('a')]), m: start });
    expect(everything.l!.entries.a).toEqual({ itemId: 'a', status: 'done', doneAt: at.toISOString() });
    expect(everything.m).toBe(start);
  });

  it('makes an example theirs, where only being asked about one does not', () => {
    const shipped = asExample(tick(createTracker(list), 'a', at));
    const mine = (tracker: typeof shipped) => ownProgress(claim(shipped, tracker)).entries.a?.status;
    expect(mine(setPictures(shipped, 'a', [picture('a')]))).toBe('done');
    expect(mine(setPictureOffered(shipped, 'a'))).not.toBe('done');
  });

  it('is suggested once', () => {
    const asked = setPictureOffered(createTracker(list), 'a');
    expect(setPictureOffered(asked, 'a')).toBe(asked);
  });
});

it('knows which pictures nothing has any more', () => {
  const start = createTracker(list);
  const before = { l: setPictures(setPictures(start, 'a', [picture('a')]), 'b', [picture('b')]), m: setPictures(start, 'a', [picture('b')]) };
  expect(picturesIn(before)).toEqual(new Set(['a'.repeat(32), 'b'.repeat(32)]));
  expect(picturesDropped(before, before)).toEqual([]);
  expect(picturesDropped(before, { ...before, l: tick(before.l, 'c', at) })).toEqual([]);
  // The one still used on another list stays.
  expect(picturesDropped(before, { m: before.m })).toEqual(['a'.repeat(32)]);
  expect(picturesDropped(before, {})).toHaveLength(2);
});

it('takes only its own kind of id', () => {
  expect(isPictureId('0123456789abcdef'.repeat(2))).toBe(true);
  for (const bad of ['', '../x', 'A'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), `${'a'.repeat(32)}\n`, null, 7]) expect(isPictureId(bad)).toBe(false);
});

it('names a copy after the thing, with nothing in it a file system would mind', () => {
  const { id } = picture('a');
  expect(pictureFile('The Anchor', { id })).toBe('pictures/the-anchor-aaaaaaaa.jpg');
  expect(pictureFile('../../Crème brûlée: 50/50?', { id })).toBe('pictures/creme-brulee-50-50-aaaaaaaa.jpg');
  expect(pictureFile('日本', { id })).toBe('pictures/picture-aaaaaaaa.jpg');
});

describe('cropping', () => {
  it('starts with as much as fits, from the middle, or a little above it when standing up', () => {
    expect(startCrop(1280, 960)).toEqual({ x: 0.125, y: 0, side: 1 });
    expect(startCrop(500, 500)).toEqual({ x: 0, y: 0, side: 1 });
    const tall = startCrop(720, 1280);
    expect(tall.x).toBe(0);
    expect(tall.y).toBeGreaterThan(0.1);
    expect(tall.y).toBeLessThan((1 - 720 / 1280) / 2);
  });

  it('never leaves the picture, however it is dragged and zoomed', () => {
    for (const [w, h] of [[1280, 400], [400, 1280], [64, 64], [1280, 1279]] as const) {
      let crop = startCrop(w, h);
      for (let i = 0; i < 400; i++) {
        crop = i % 3 ? moveCrop(crop, Math.sin(i * 7) * 2, Math.cos(i * 5) * 2, w, h) : zoomCrop(crop, 0.5 + (i % 7) / 3, w, h);
        const cut = cropPixels(crop, w, h);
        expect(crop.side).toBeGreaterThanOrEqual(TIGHTEST);
        expect(cut.width).toBe(cut.height);
        expect(cut.originX).toBeGreaterThanOrEqual(0);
        expect(cut.originY).toBeGreaterThanOrEqual(0);
        expect(cut.originX + cut.width).toBeLessThanOrEqual(w);
        expect(cut.originY + cut.height).toBeLessThanOrEqual(h);
      }
    }
  });

  it('comes closer about its own middle, and no closer than prints well', () => {
    const near = zoomCrop({ x: 0, y: 0, side: 1 }, 2, 1000, 1000);
    expect(near).toEqual({ x: 0.25, y: 0.25, side: 0.5 });
    expect(zoomCrop(near, 100, 1000, 1000).side).toBe(TIGHTEST);
    expect(zoomCrop(near, 0.001, 1000, 1000)).toEqual({ x: 0, y: 0, side: 1 });
    expect(fitCrop({ x: 9, y: -4, side: 9 }, 1000, 500)).toEqual({ x: 0.5, y: 0, side: 1 });
  });
});

it('has limits that agree with each other', () => {
  expect(PICTURE_LIMITS.pictures * PICTURE_LIMITS.bytes).toBeGreaterThan(PICTURE_LIMITS.total);
  expect(PICTURE_LIMITS.small).toBeLessThan(PICTURE_LIMITS.side);
});
