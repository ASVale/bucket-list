/* eslint-disable @typescript-eslint/no-require-imports -- each form is loaded after its mocks */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { FormId } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { StageProvider } from '@/ui/shell/stage';

import { catalogue } from '../catalogue';
import { buildFixture } from '../fixtures';
import { pickWords } from '../shared/pickWords';
import { FORMS, propsOf, said, type Node } from '../testing';

jest.setTimeout(60_000);

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/typeface', () => ({ useSharedTypeface: () => require('@shopify/react-native-skia').Skia }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../testing').drawsNothing());

type Dress = Exclude<FormId, 'plain'>;

/**
 * Not done yet. Each is expected to fail, and the test says so when it no longer
 * does: take the form off the list then.
 */
const TO_DO: readonly Dress[] = [];

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Points 4, 5 and 11 of the contract, on the page as it opens. */
async function offers(id: Dress, width: number) {
  const base = sampleCollections.find((one) => one.id === catalogue[id].drawnFor) ?? sampleCollections.find(({ formId }) => formId === id)!;
  const { collection, tracker } = buildFixture('sample', base, sampleSeeds[base.id]);
  const props = propsOf(collection, tracker);
  const Form = FORMS[id]().default;
  const view = await render(<StageProvider width={width} height={820}><Form {...props} /></StageProvider>);
  try {
    await act(async () => void jest.advanceTimersByTime(3000));
    const names = screen.getAllByRole('button').map(({ props: own }) => String(own.accessibilityLabel ?? own['aria-label'] ?? ''));
    expect(names[names.indexOf('Turn over to the plain list') - 1]).toBe('Add to this list');
    await fireEvent.press(screen.getByRole('button', { name: 'Add to this list' }));
    expect(props.actions.add).toHaveBeenCalledTimes(1);

    const words = said(view.root as unknown as Node).map(tidy);
    const { full, short, spoken } = pickWords(collection);
    // Seen, whole or short, and read out whole. A checklist is gone through, not chosen from: it has no pick button.
    if (collection.kind !== 'checklist') {
      expect(words.some((one) => one === full || one === short)).toBe(true);
      expect(names).toContain(spoken);
    }
    expect(words.some((one) => one.includes(catalogue[id].howToTick))).toBe(true);
  } finally {
    await view.unmount();
  }
}

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

describe.each(Object.keys(FORMS) as Dress[])('%s', (id) => {
  const check = TO_DO.includes(id) ? test.failing : test;
  check.each([393, 760])('can be added to, picks in plain words and says how to tick (%i wide)', (width) => offers(id, width));
});

test('every form says how to tick, in one sentence', () => {
  for (const { id, howToTick } of Object.values(catalogue)) {
    expect([id, howToTick]).toEqual([id, expect.stringMatching(/^To tick one off, .{20,90}\.$/)]);
  }
});
