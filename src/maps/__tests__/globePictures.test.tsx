import { render } from '@testing-library/react-native';
import { StrictMode, type ReactNode } from 'react';

import { drawChosen, drawPictures } from '../canvas/globeTextures';
import { Globe, type GlobeProps } from '../canvas/Globe';
import { dressFor } from '../dress';
import { skPath } from '../pins/SkiaArt';

interface Image { name: string; live: boolean; dispose(): void }
const mockImages: Image[] = [];
const mockImage = (name: string): Image => {
  const image = { name, live: true, dispose: () => void (image.live = false) };
  mockImages.push(image);
  return image;
};
const live = () => mockImages.filter((image) => image.live).map((image) => image.name);
const mockAsked: (() => void)[] = [];
const settle = () => { while (mockAsked.length) mockAsked.splice(0).forEach((work) => work()); };
/** What the canvas was last given to draw with. */
let mockShown: Image[] = [];

jest.mock('react-native-worklets', () => ({
  scheduleOnUI: (work: () => void) => void mockAsked.push(work),
  scheduleOnRN: (work: () => void) => work(),
}));
jest.mock('@shopify/react-native-skia', () => {
  const Inside = ({ children }: { children?: ReactNode }) => children ?? null;
  return {
    Canvas: Inside, Fill: Inside, Shader: Inside, Path: () => null, DashPathEffect: () => null,
    ImageShader: ({ image }: { image: Image }) => {
      mockShown.push(image);
      return null;
    },
    Skia: { Color: () => [0, 0, 0, 1], Path: { MakeFromSVGString: jest.fn((d: string) => ({ d })) } },
  };
});
jest.mock('react-native-reanimated', () => {
  const { useState } = jest.requireActual('react');
  const shared = (value: unknown) => ({ get: () => value, set: (to: unknown) => void (value = to) });
  return {
    Easing: { out: () => null, inOut: () => null }, cancelAnimation() {}, withTiming: (to: number) => to, withDecay: () => 0,
    useSharedValue: (first: unknown) => useState(() => shared(first))[0],
    useDerivedValue: () => ({}),
  };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: ReactNode }) => children,
  usePanGesture: () => ({}), usePinchGesture: () => ({}), useTapGesture: () => ({}), useExclusiveGestures: () => ({}), useSimultaneousGestures: () => ({}),
}));
// Its projections come as a kind of module jest does not read.
jest.mock('../world/shapes', () => ({ shapeAt: () => undefined }));
jest.mock('../canvas/globeShader', () => ({ globeEffect: () => ({}) }));
jest.mock('../canvas/globeTextures', () => ({
  MASK_WIDTH: 2048, CHOSEN_WIDTH: 1024,
  drawPictures: jest.fn(() => ({ masks: mockImage('masks'), lines: mockImage('lines') })),
  drawChosen: jest.fn((_world, _regions, _dots, id) => mockImage(`chosen ${id}`)),
  disposePictures: ({ masks, lines }: Record<string, Image>) => [masks, lines].forEach((one) => one.dispose()),
}));

const props = {
  world: {}, size: { width: 393, height: 700 }, margin: { top: 0, right: 0, bottom: 0, left: 0 }, dress: dressFor('departure-board'),
  regions: new Map(), dots: [], filter: 'all', selectedId: null, nextId: null, reduced: true, startAt: [0, 0], label: 'Globe', onSelect: () => {},
} as unknown as GlobeProps;

beforeEach(() => {
  mockImages.length = 0;
  mockAsked.length = 0;
  mockShown = [];
  jest.clearAllMocks();
});

it('gives its pictures back when it is closed', async () => {
  for (let visit = 0; visit < 3; visit++) {
    const view = await render(<Globe {...props} />);
    settle();
    expect(live()).toEqual(['masks', 'lines', 'chosen null']);
    await view.unmount();
    settle();
    expect(live()).toEqual([]);
  }
});

it('keeps one picture of the chosen country, however many are looked at', async () => {
  const view = await render(<Globe {...props} />);
  for (const id of ['fr', 'es', 'it']) {
    mockShown = [];
    await view.rerender(<Globe {...props} selectedId={id} />);
    settle();
    expect(mockShown.at(-1)).toMatchObject({ name: `chosen ${id}`, live: true });
  }
  expect(live()).toEqual(['masks', 'lines', 'chosen it']);
  expect(drawPictures).toHaveBeenCalledTimes(1);
  await view.unmount();
});

it('draws with live pictures when effects are run twice', async () => {
  const view = await render(<StrictMode><Globe {...props} /></StrictMode>);
  settle();
  expect(drawChosen).toHaveBeenCalledTimes(2);
  expect(mockShown.slice(-3).map((image) => image.live)).toEqual([true, true, true]);
  expect(live()).toHaveLength(3);
  await view.unmount();
  settle();
  expect(live()).toEqual([]);
});

it('keeps the outlines in use and lets old ones go', () => {
  const { MakeFromSVGString } = jest.requireMock('@shopify/react-native-skia').Skia.Path;
  const pin = skPath('pin');
  for (let tick = 0; tick < 500; tick++) {
    skPath(`visited after ${tick} ticks`);
    expect(skPath('pin')).toBe(pin);
  }
  MakeFromSVGString.mockClear();
  skPath('visited after 499 ticks');
  expect(MakeFromSVGString).not.toHaveBeenCalled();
  skPath('visited after 0 ticks');
  expect(MakeFromSVGString).toHaveBeenCalledTimes(1);
});
