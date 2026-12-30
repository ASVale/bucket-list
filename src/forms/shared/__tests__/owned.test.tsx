import { act, render } from '@testing-library/react-native';
import { StrictMode, useCallback } from 'react';
import { Text } from 'react-native';

import { InUse, own, useOwned } from '../owned';

/** What has been asked of the UI thread and not yet done. */
const mockAsked: (() => void)[] = [];
jest.mock('react-native-worklets', () => ({
  scheduleOnUI: (work: () => void) => void mockAsked.push(work),
  scheduleOnRN: (work: () => void) => work(),
}));
const trip = () => mockAsked.splice(0).forEach((work) => work());
const settle = () => { while (mockAsked.length) trip(); };

interface Atlas { id: number; live: boolean }
let made: Atlas[] = [];
const make = () => {
  const atlas = { id: made.length + 1, live: true };
  made.push(atlas);
  return own(atlas, (one) => {
    if (!one.live) throw new Error('freed twice');
    one.live = false;
  });
};
const live = () => made.filter((one) => one.live).map((one) => one.id);

function Board({ size }: { size: number }) {
  const owned = useOwned(useCallback(() => (size ? make() : null), [size]));
  return owned ? <><InUse of={owned} /><Text testID="drawing">{owned.value.id}</Text></> : null;
}

beforeEach(() => {
  made = [];
  mockAsked.length = 0;
});

it('frees when the last user has finished, and not before the frames already asked for', () => {
  const owned = make();
  const [one, two] = [owned.hold(), owned.hold()];
  one();
  one();
  settle();
  expect(live()).toEqual([1]);
  two();
  expect(live()).toEqual([1]);
  trip();
  expect(live()).toEqual([1]);
  trip();
  expect(live()).toEqual([]);
});

it('does not free what is taken up again in the meantime', () => {
  const owned = make();
  owned.hold()();
  const done = owned.hold();
  settle();
  expect(live()).toEqual([1]);
  done();
  settle();
  expect(live()).toEqual([]);
});

it('frees on unmount, and gives the next mount a live one', async () => {
  for (const visit of [1, 2, 3]) {
    const view = await render(<Board size={1} />);
    settle();
    expect(live()).toEqual([visit]);
    expect(view.getByTestId('drawing')).toHaveTextContent(String(visit));
    await view.unmount();
    settle();
    expect(live()).toEqual([]);
  }
});

it('frees the old one when a new one takes its place', async () => {
  const view = await render(<Board size={1} />);
  await view.rerender(<Board size={2} />);
  // Still there for a canvas that has not heard yet.
  expect(live()).toEqual([1, 2]);
  settle();
  expect(live()).toEqual([2]);
  expect(view.getByTestId('drawing')).toHaveTextContent('2');
  await view.rerender(<Board size={0} />);
  settle();
  expect(live()).toEqual([]);
  expect(view.queryByTestId('drawing')).toBeNull();
});

it('draws with a live one when effects are run twice', async () => {
  const view = await render(<StrictMode><Board size={1} /></StrictMode>);
  await act(async () => settle());
  // Made twice, or this proves nothing.
  expect(made).toHaveLength(2);
  expect(live()).toEqual([2]);
  expect(view.getByTestId('drawing')).toHaveTextContent('2');
  await view.unmount();
  settle();
  expect(live()).toEqual([]);
});

it('waits for the canvas, whose own tree lets go later than the page', async () => {
  const owned = make();
  const page = owned.hold();
  const canvas = await render(<InUse of={owned} />);
  page();
  settle();
  expect(live()).toEqual([1]);
  await canvas.unmount();
  settle();
  expect(live()).toEqual([]);
});
