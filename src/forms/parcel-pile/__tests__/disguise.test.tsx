/* eslint-disable @typescript-eslint/no-require-imports -- the form is loaded after its mocks */
import { act, fireEvent, render } from '@testing-library/react-native';

import { createTracker, nextUp, statsOf, toViews, type Collection } from '@/core';
import { StageProvider } from '@/ui/shell/stage';

import type { ListFormProps } from '../../contract';
import { said, type Node } from '../../testing';
import ParcelPile from '../index';

jest.setTimeout(30_000);
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../../testing').drawsNothing());

const collection: Collection = {
  id: 'c', kind: 'queue', ranked: true, formId: 'parcel-pile', title: 'Gift ideas', wording: { done: 'wrapped', todo: 'to find', noun: 'idea' },
  items: ['Telescope', 'Ukulele', 'Marmalade'].map((title) => ({ id: title, title, group: 'Mum' })),
};
const SECRET = /telescope|ukulele|marmalade/i;

function props(): ListFormProps {
  const items = toViews(collection, createTracker(collection, { done: [{ itemId: 'Marmalade', doneAt: '2026-02-02T12:00:00Z' }] }));
  const todo = items.filter(({ status }) => status === 'todo');
  return {
    collection, items, stats: statsOf(items), next: nextUp(items), todo, shortlist: todo, rest: [], done: items.filter(({ status }) => status === 'done'),
    actions: {
      tick: jest.fn(), untick: jest.fn(), openItem: jest.fn(), makeNext: jest.fn(), shortlist: jest.fn(), unshortlist: jest.fn(),
      add: jest.fn(), flip: jest.fn(), back: jest.fn(), pick: () => todo[0], together: jest.fn(),
    },
  };
}

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

test('nothing gives a name away while they are disguised, and all is as it was afterwards', async () => {
  const given = props();
  const view = await render(<StageProvider width={393} height={820}><ParcelPile {...given} /></StageProvider>);
  const words = () => said(view.root as unknown as Node).join('\n');
  const press = async (label: RegExp) => {
    await fireEvent.press(view.getAllByLabelText(label)[0]);
    await act(async () => void jest.advanceTimersByTime(1000));
  };
  await act(async () => void jest.advanceTimersByTime(1000));
  expect(words()).toMatch(SECRET);

  await press(/^Somebody is coming/);
  expect(words()).not.toMatch(SECRET);
  for (const label of [/socks/, /^Pick .* for me/, /plain list/i]) {
    await press(label);
    expect(words()).toMatch(/Not while they’re looking/);
    await act(async () => void jest.advanceTimersByTime(5000));
    expect(words()).not.toMatch(SECRET);
  }
  await press(/^Wrapped, /);
  await press(/socks/);
  await act(async () => void jest.advanceTimersByTime(5000));
  expect(words()).not.toMatch(SECRET);
  for (const action of [given.actions.flip, given.actions.tick, given.actions.untick, given.actions.openItem]) expect(action).not.toHaveBeenCalled();

  await press(/^Coast is clear/);
  await press(/^To find, /);
  expect(words()).toMatch(/Telescope/);
  await press(/plain list/i);
  expect(given.actions.flip).toHaveBeenCalled();
  await view.unmount();
});
