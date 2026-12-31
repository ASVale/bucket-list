/* eslint-disable @typescript-eslint/no-require-imports -- mocks are loaded where they are made */
import { act, fireEvent, render } from '@testing-library/react-native';

import { sampleCollections, sampleSeeds } from '@/data/sample';

import { buildFixture, type FixtureName } from '../../fixtures';
import { propsOf, type Node } from '../../testing';
import ContourMap from '..';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/typeface', () => ({ useSharedTypeface: () => require('@shopify/react-native-skia').Skia }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => ({ ...require('../../testing').noGestures(), usePinchGesture: () => ({}) }));
jest.mock('react-native-reanimated', () => require('../../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../../testing').drawsNothing());

async function open(name: FixtureName) {
  const base = sampleCollections.find(({ id }) => id === 'parks')!;
  const { collection, tracker } = buildFixture(name, base, sampleSeeds.parks);
  const props = propsOf(collection, tracker);
  const screen = await render(<ContourMap {...props} />);
  return { props, screen };
}
type Line = { kind: string; key: string };
/** What the one list on the page was given to show. */
function rowsIn(node: Node): Line[] {
  if (Array.isArray(node.props?.data)) return node.props.data as Line[];
  return (node.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : rowsIn(child)));
}
const listed = (screen: Awaited<ReturnType<typeof open>>['screen']) =>
  rowsIn(screen.root as unknown as Node).filter(({ kind }) => kind === 'item').map(({ key }) => key);

describe('colour in the contours', () => {
  it.each(['sample', 'none-done', 'long'] as const)('lists everything still to do, and everything done on the other tab (%s)', async (name) => {
    const { props, screen } = await open(name);
    expect(listed(screen)).toEqual([...props.shortlist, ...props.rest].map(({ id }) => id));
    if (props.done.length === 0) return;
    await fireEvent.press(screen.getByRole('tab', { name: /^Visited/ }));
    expect(listed(screen).sort()).toEqual(props.done.map(({ id }) => id).sort());
  });

  it.each(['empty', 'one', 'all-done'] as const)('opens with nothing or nearly nothing to list (%s)', async (name) => {
    const { screen } = await open(name);
    expect(screen.getAllByRole('tab')).toHaveLength(2);
  });

  it('pencils one in, makes it next, and rubs one out', async () => {
    const { props, screen } = await open('sample');
    const item = props.rest.find(({ id }) => id !== props.next?.id)!;
    await fireEvent.press(screen.getByLabelText(new RegExp(`put ${item.title} on the shortlist`)));
    expect(props.actions.shortlist).toHaveBeenCalledWith(item.id);
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${item.title}, `)));
    await fireEvent.press(screen.getByLabelText(`Make it next: ${item.title}`));
    expect(props.actions.makeNext).toHaveBeenCalledWith(item.id);
    expect(props.actions.tick).not.toHaveBeenCalled();
  });

  it('lands the compass on the one that was picked', async () => {
    jest.useFakeTimers();
    const { props, screen } = await open('sample');
    await fireEvent.press(screen.getByLabelText('Pick a park for me'));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    const { title } = props.actions.pick('todo')!;
    expect(screen.getByText(`The compass says ${title}.`)).toBeTruthy();
    expect(screen.getByLabelText('Pick another')).toBeTruthy();
    jest.useRealTimers();
  });
});
