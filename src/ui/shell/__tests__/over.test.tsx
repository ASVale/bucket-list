import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { BySystem, closeOver, Over, OverLayer } from '../Over';

let mockPath = '/list/pubs/timeline';
jest.mock('expo-router', () => ({ usePathname: () => mockPath }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 50, bottom: 34, left: 0, right: 0 }),
}));

const page = (onClose: () => void, open = true) => (
  <>
    {open ? <Over label="Filters" onClose={onClose}><Text>Only the near ones</Text></Over> : null}
    <OverLayer foot={62} rail={0} />
  </>
);

beforeEach(() => {
  mockPath = '/list/pubs/timeline';
});

it('stops at the tab bar', async () => {
  await render(page(() => {}));
  let above = screen.getByText('Only the near ones').parent;
  const styles: unknown[] = [];
  for (; above; above = above.parent) styles.push(above.props.style);
  expect(JSON.stringify(styles)).toContain('"bottom":96');
});

it('is put away when a tab is pressed, and goes when the page does', async () => {
  const onClose = jest.fn();
  const { rerender } = await render(page(onClose));
  await act(async () => closeOver());
  expect(onClose).toHaveBeenCalledTimes(1);
  await rerender(page(onClose, false));
  expect(screen.queryByText('Only the near ones')).toBeNull();
  await act(async () => closeOver());
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('is put away when they go to another page', async () => {
  const onClose = jest.fn();
  const { rerender } = await render(page(onClose));
  mockPath = '/me';
  await rerender(page(onClose));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('is over the system’s own sheet when it is opened from one', async () => {
  await render(<BySystem.Provider value>{page(() => {})}</BySystem.Provider>);
  expect(screen.getAllByText('Only the near ones')).toHaveLength(1);
});

it.each([['over the page', false], ['over the system’s own sheet', true]])('has a name and is left by a scrub, %s', async (_, bySystem) => {
  const onClose = jest.fn();
  await render(<BySystem.Provider value={bySystem}>{page(onClose)}</BySystem.Provider>);
  const over = screen.getByLabelText('Filters');
  // Over a sheet there is nothing beside it to go to. Over the page the tabs can still be reached.
  expect(over.props.accessibilityViewIsModal).toBe(bySystem);
  await fireEvent(over, 'accessibilityEscape');
  expect(onClose).toHaveBeenCalledTimes(1);
});
