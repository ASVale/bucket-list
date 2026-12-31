/* eslint-disable @typescript-eslint/no-require-imports -- each form is loaded after its mocks */
import { act, render } from '@testing-library/react-native';
import type { ComponentType } from 'react';
import { StyleSheet } from 'react-native';

import type { FormId } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { HELD_BACK, PAINTED } from '@/ui/a11y/textScale';
import { StageProvider } from '@/ui/shell/stage';

import { catalogue } from '../catalogue';
import type { ListFormProps } from '../contract';
import { buildFixture } from '../fixtures';
import { propsOf } from '../testing';

jest.setTimeout(60_000);

const mockDevice = { fontScale: 1 };
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: () => ({ width: 393, height: 852, scale: 3, fontScale: mockDevice.fontScale }),
}));
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/typeface', () => ({ useSharedTypeface: () => require('@shopify/react-native-skia').Skia }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../testing').drawsNothing());

type Painted = Exclude<FormId, 'plain'>;
const FORMS: Record<Painted, () => { default: ComponentType<ListFormProps> }> = {
  'tape-shelf': () => require('../tape-shelf'),
  'end-credits': () => require('../end-credits'),
  'the-hob': () => require('../the-hob'),
  'world-map': () => require('../world-map'),
  'scarf-rail': () => require('../scarf-rail'),
  'beer-mats': () => require('../beer-mats'),
  'fell-skyline': () => require('../fell-skyline'),
  'water-map': () => require('../water-map'),
  'bedside-books': () => require('../bedside-books'),
  'fridge-pad': () => require('../fridge-pad'),
  'shadow-board': () => require('../shadow-board'),
  'table-map': () => require('../table-map'),
  'contour-map': () => require('../contour-map'),
  'parcel-pile': () => require('../parcel-pile'),
  'cinema-tickets': () => require('../cinema-tickets'),
  'chalkboard-menu': () => require('../chalkboard-menu'),
  'departure-board': () => require('../departure-board'),
  'sticker-album': () => require('../sticker-album'),
  'water-vials': () => require('../water-vials'),
  'date-due-slip': () => require('../date-due-slip'),
};

const words = (children: unknown): string =>
  Array.isArray(children) ? children.map(words).join('') : typeof children === 'string' || typeof children === 'number' ? String(children) : '';

/** Every piece of text on a form, and how large it is drawn on a device set to `fontScale`. */
async function sizes(id: Painted, fontScale: number): Promise<Map<string, number>> {
  mockDevice.fontScale = fontScale;
  const base = sampleCollections.find((one) => one.id === catalogue[id].drawnFor) ?? sampleCollections.find((one) => one.formId === id) ?? sampleCollections[0];
  const { collection, tracker } = buildFixture('sample', base, sampleSeeds[base.id]);
  const Form = FORMS[id]().default;
  const view = await render(<StageProvider width={393} height={820}><Form {...propsOf(collection, tracker)} /></StageProvider>);
  await act(async () => void jest.advanceTimersByTime(3000));
  const found = new Map<string, number>();
  for (const { props } of view.root!.queryAll((node) => node.type === 'Text')) {
    const says = words(props.children).trim();
    const size = StyleSheet.flatten(props.style)?.fontSize;
    if (!says || !size) continue;
    const grows = props.allowFontScaling === false ? 1 : Math.min(fontScale, props.maxFontSizeMultiplier || Infinity);
    found.set(says, Math.max(found.get(says) ?? 0, size * grows));
  }
  await view.unmount();
  return found;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

interface Fs { readFileSync(path: string, encoding: 'utf8'): string; readdirSync(path: string, options: { recursive: true }): string[] }
const fs = jest.requireActual<Fs>('fs');

const listed = (id: string) => Object.entries(HELD_BACK).filter(([piece]) => piece.startsWith(`${id}/`)).map(([, { most }]) => most);

/** Sizes are rounded to a half, so nothing comes out at exactly 1.35. */
const NEAR = 0.07;
/** Words fitted to a drawn thing can break differently on a larger one, and come out a little past the limit. */
const FITTED = 0.2;

it.each(Object.keys(FORMS) as Painted[])('%s: its words grow to the shared limit and no further, or the piece is listed', async (id) => {
  const usual = await sizes(id, 1);
  const large = await sizes(id, 3);
  const least = Math.min(PAINTED, ...listed(id));
  const ratios = [...usual].filter(([one]) => large.has(one)).map(([one, size]) => [one, Math.round((large.get(one)! / size) * 100) / 100] as const);
  expect(ratios.length).toBeGreaterThan(3);
  expect(ratios.filter(([, ratio]) => ratio < least - NEAR || ratio > PAINTED + FITTED)).toEqual([]);
  // Listed or not, most of what is on it does grow.
  if (id !== 'departure-board') expect(ratios.filter(([, ratio]) => ratio > 1.15).length).toBeGreaterThan(ratios.length / 2);
});

it('everything listed is a piece that is there, and says why', () => {
  for (const [piece, { most, why }] of Object.entries(HELD_BACK)) {
    const [form, file] = piece.split('/');
    expect(fs.readdirSync(`src/forms/${form}`, { recursive: true }).map((path) => path.replace(/\\/g, '/').split('/').at(-1))).toContain(`${file}.tsx`);
    expect(most).toBeLessThan(PAINTED);
    expect(why.length).toBeGreaterThan(10);
  }
});

it('no form sets a limit of its own', () => {
  const own = fs.readdirSync('src/forms', { recursive: true })
    .map((path) => path.replace(/\\/g, '/'))
    .filter((path) => path.endsWith('.tsx') && !path.includes('__tests__'))
    // 1 is for text that has the scale in its size already.
    .filter((path) => /maxFontSizeMultiplier=\{(?!1\})[\d.]+\}/.test(fs.readFileSync(`src/forms/${path}`, 'utf8')));
  expect(own).toEqual([]);
});
