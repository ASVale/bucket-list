/* eslint-disable @typescript-eslint/no-require-imports -- the form is loaded after its mocks */
import { act, fireEvent, render } from '@testing-library/react-native';

import { matchRecipe, type ItemView } from '@/core';
import { collection as sample, seed } from '@/data/sample/recipes';
import { buildFixture } from '@/forms/fixtures';
import { StageProvider } from '@/ui/shell/stage';

import type { ListFormProps } from '../../contract';
import TheHob from '..';
import { propsOf } from '../../testing';

jest.setTimeout(30_000);
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../../testing').drawsNothing());

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());
const pass = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

async function open(change: (props: ListFormProps) => Partial<ListFormProps['actions']> = () => ({}), width = 393) {
  const { collection, tracker } = buildFixture('sample', sample, seed);
  const plain = propsOf(collection, tracker);
  const actions = { ...plain.actions, tick: jest.fn(), makeNext: jest.fn(), openItem: jest.fn(), openRecipe: jest.fn(), flip: jest.fn(), back: jest.fn(), ...change(plain) };
  const props = { ...plain, actions };
  const view = await render(<StageProvider width={width} height={852}><TheHob {...props} /></StageProvider>);
  await pass(100);
  return { view, props, actions };
}

const wants = { maxMinutes: 40, ingredients: ['garlic'] };
async function ask(view: Awaited<ReturnType<typeof open>>['view']) {
  await fireEvent.press(view.getByLabelText(/^Time to cook: Any time/));
  await fireEvent.press(view.getByLabelText(/^Up to 40 min/));
  await fireEvent.press(view.getByLabelText(/^garlic, in/));
  await fireEvent.press(view.getByLabelText(/^Show \d+ dish/));
  await pass(100);
}

describe('the hob', () => {
  it('ticks by turning the ring off, once the plate has gone up', async () => {
    const { view, props, actions } = await open();
    await fireEvent.press(view.getByLabelText(/Turn it off/));
    expect(actions.tick).not.toHaveBeenCalled();
    await pass(3000);
    expect(actions.tick).toHaveBeenCalledTimes(1);
    expect(actions.tick).toHaveBeenCalledWith(props.next!.id);
  });

  it('ticks any line with its plate, and does not lose it if the page is left', async () => {
    const { view, props, actions } = await open();
    const { id, title } = props.todo[2];
    await fireEvent.press(view.getByLabelText(`Mark ${title} as cooked`));
    await fireEvent.press(view.getByLabelText(/^Cooked, \d/));
    expect(actions.tick).toHaveBeenCalledWith(id);
    await pass(3000);
    expect(actions.tick).toHaveBeenCalledTimes(1);
  });

  it('asks before a pan is put on next', async () => {
    const { view, props, actions } = await open();
    const { id, title } = props.todo[1];
    await fireEvent.press(view.getByLabelText(`Put it on next: ${title}`));
    expect(actions.makeNext).not.toHaveBeenCalled();
    await fireEvent.press(view.getByLabelText(`Put it on next: ${title}, now`));
    expect(actions.makeNext).toHaveBeenCalledWith(id);
  });

  it('shows only what fits the time and the ingredients, on both tabs', async () => {
    const { view, props } = await open();
    await ask(view);
    const fits = (one: ItemView) => matchRecipe(one, wants) === 'yes';
    expect(props.todo.some(fits)).toBe(true);
    for (const one of props.todo) expect(view.queryAllByText(one.title).length > 0).toBe(fits(one));
    await fireEvent.press(view.getByLabelText(/^Cooked, \d/));
    await pass(100);
    for (const one of props.done) expect(view.queryAllByText(one.title).length > 0).toBe(fits(one));
  });

  it('strikes only for what fits', async () => {
    let at = 0;
    const { view, props } = await open(({ todo }) => ({ pick: () => todo[at++ % todo.length] }));
    await ask(view);
    const fits = props.todo.filter((one) => matchRecipe(one, wants) === 'yes');
    for (let i = 0; i < 4; i++) {
      await fireEvent.press(view.getByLabelText(/^Strike a light/));
      await pass(5000);
      const [picked] = view.getAllByRole('header').map(({ children }) => String(children[0])).filter((text) => props.items.some(({ title }) => title === text));
      expect(fits.map(({ title }) => title)).toContain(picked);
    }
  });
});
