import { render } from '@testing-library/react-native';
import { StrictMode } from 'react';

import { boardMetrics } from '../metrics';
import { buildAtlas } from '../flaps/atlas';
import { FlapProvider, useFlaps, type FlapEngine } from '../flaps/FlapOverlay';

/** Skia objects that know whether they have been disposed of. */
interface Thing { kind: string; live: boolean; dispose(): void }
const mockThings: Thing[] = [];
const mockThing = (kind: string, more: object = {}): Thing => {
  const thing: Thing = {
    kind,
    live: true,
    dispose() {
      if (!thing.live) throw new Error(`${kind} disposed of twice`);
      thing.live = false;
    },
    ...more,
  };
  mockThings.push(thing);
  return thing;
};
const live = (kind: string) => mockThings.filter((thing) => thing.kind === kind && thing.live);

/** The frame the board draws, as last given to Reanimated. */
let mockFrame: (now: number, before: number) => void = () => {};
const mockAsked: (() => void)[] = [];
const settle = () => { while (mockAsked.length) mockAsked.splice(0).forEach((work) => work()); };

// A browser, where one thread does everything.
jest.mock('react-native/Libraries/Utilities/Platform', () => {
  const Platform = { OS: 'web', select: (of: Record<string, unknown>) => of.web ?? of.default };
  return { __esModule: true, default: Platform, ...Platform };
});
jest.mock('react-native-worklets', () => ({
  scheduleOnUI: (work: (...args: unknown[]) => void, ...args: unknown[]) => void mockAsked.push(() => work(...args)),
  scheduleOnRN: (work: (...args: unknown[]) => void, ...args: unknown[]) => work(...args),
}));
jest.mock('react-native-reanimated', () => {
  const { useState } = jest.requireActual('react');
  const shared = (value: unknown) => ({ get: () => value, set: (to: unknown) => void (value = to) });
  return {
    Easing: {},
    useSharedValue: (first: unknown) => useState(() => shared(first))[0],
    useReducedMotion: () => false,
    useAnimatedReaction: (_: unknown, react: typeof mockFrame) => void (mockFrame = react),
    withTiming: (to: number) => to,
  };
});
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Picture: () => null,
  Skia: {
    XYWHRect: () => ({ setXYWH: () => {} }),
    RSXform: () => ({ set: () => {} }),
    Paint: () => mockThing('paint'),
    PictureRecorder: () =>
      mockThing('recorder', {
        beginRecording: () => ({
          save() {}, restore() {}, clipRect() {},
          drawAtlas(image: Thing) {
            if (!image.live) throw new Error('drawn after it was freed');
          },
        }),
        finishRecordingAsPicture: () => mockThing('picture'),
      }),
  },
}));
jest.mock('../../shared/typeface', () => ({ useSharedTypeface: () => 'Space Mono' }));
jest.mock('../flaps/atlas', () => {
  const part = { x: 0, y: 0, width: 10, height: 20, half: 10, stepX: 12, group: 100 };
  return { PHASES: 4, buildAtlas: jest.fn(() => ({ image: mockThing('atlas'), scale: 2, big: part, small: part })) };
});

const phone = boardMetrics(393, 852, { top: 0, bottom: 0 });
const tablet = boardMetrics(1180, 820, { top: 0, bottom: 0 });

let engine: FlapEngine;
function Rows() {
  const flaps = useFlaps();
  // eslint-disable-next-line react-hooks/globals -- handed to the test
  engine = flaps;
  return null;
}
const board = (metrics = phone) => <FlapProvider metrics={metrics}><Rows /></FlapProvider>;
const spin = () => {
  engine.run([{ x: 0, y: 0, space: 'screen', size: 'big', cells: [{ x: 0, seq: [1, 2, 3], delay: 0, duration: 900, ease: 0 }] }], {});
  mockAsked.splice(0).forEach((work) => work());
};

beforeEach(() => {
  mockThings.length = 0;
  mockAsked.length = 0;
  (buildAtlas as jest.Mock).mockClear();
});

it('gives the flap pictures back on leaving, and has live ones on the next visit', async () => {
  for (let visit = 1; visit <= 3; visit++) {
    const view = await render(board());
    settle();
    expect(engine.ready).toBe(true);
    expect(live('atlas')).toHaveLength(1);
    spin();
    mockFrame(16, 0);
    mockFrame(32, 16);
    await view.unmount();
    settle();
    expect(live('atlas')).toHaveLength(0);
  }
  expect(buildAtlas).toHaveBeenCalledTimes(3);
});

it('swaps them when the board changes size', async () => {
  const view = await render(board());
  await view.rerender(board(tablet));
  settle();
  expect(buildAtlas).toHaveBeenCalledTimes(2);
  expect(live('atlas')).toHaveLength(1);
  spin();
  expect(() => mockFrame(16, 0)).not.toThrow();
  await view.unmount();
});

it('turns with live pictures when effects are run twice', async () => {
  const view = await render(<StrictMode>{board()}</StrictMode>);
  settle();
  expect(buildAtlas).toHaveBeenCalledTimes(2);
  expect(live('atlas')).toHaveLength(1);
  // What the canvas is showing has not been freed under it either.
  expect(engine.picture.get()).toMatchObject({ live: true });
  spin();
  expect(() => mockFrame(16, 0)).not.toThrow();
  await view.unmount();
  settle();
  expect(live('atlas')).toHaveLength(0);
});

it('keeps one picture of the turning flaps, not one for every frame', async () => {
  const view = await render(board());
  settle();
  spin();
  for (let now = 16; now < 800; now += 16) mockFrame(now, now - 16);
  expect(mockThings.filter(({ kind }) => kind === 'picture').length).toBeGreaterThan(40);
  expect(live('picture')).toEqual([engine.picture.get()]);
  expect(live('recorder').length).toBeLessThanOrEqual(2);
  expect(live('paint')).toHaveLength(0);
  await view.unmount();
});
