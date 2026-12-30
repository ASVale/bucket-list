/* eslint-disable @typescript-eslint/no-require-imports -- loaded by the mocks */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler, Pressable, Text, View } from 'react-native';

import { PullOut, usePullOut } from '../PullOut';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap: jest.fn(), step: jest.fn() } }));
jest.mock('react-native-gesture-handler', () => require('../../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../../testing').standingStill());

interface Tape { id: string; title: string; ticked?: boolean }
const tapes: Tape[] = [{ id: 'a', title: 'Alpha' }, { id: 'b', title: 'Bravo' }];
const PLACE = { x: 40, y: 300, width: 30, height: 160 };
const ticked = jest.fn();

function Shelf({ items = tapes, at = PLACE }: { items?: Tape[]; at?: typeof PLACE | null }) {
  const pull = usePullOut(items);
  return (
    <View>
      {items.map((item) => (
        <Pressable key={item.id} testID={item.id} onPress={() => pull.take(item.id, at)} style={{ opacity: pull.isOut(item.id) ? 0 : 1 }}>
          <Text>{item.title}</Text>
        </Pressable>
      ))}
      <PullOut
        pull={pull}
        label={(item) => item.title}
        size={{ width: 300, height: 2000 }}
        edge={() => <View testID="edge" />}
        front={(item, { width, height, putBack }) => (
          <Pressable testID="front" accessibilityRole="button" onPress={() => putBack(() => ticked(item.id))}>
            <Text>{`${item.title} ${item.ticked ? 'seen ' : ''}${width}x${height}`}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

/** In steps, because what is set during one is drawn, and its timers started, only at the end of it. */
const pass = async (ms: number) => {
  for (let at = 0; at < ms; at += 50) await act(async () => jest.advanceTimersByTimeAsync(50));
};
const dialog = () => screen.queryByLabelText(/^(Alpha|Bravo)$/, { includeHiddenElements: true });
const opacity = (id: string) => screen.getByTestId(id, { includeHiddenElements: true }).props.style.opacity;

beforeEach(() => {
  jest.useFakeTimers();
  ticked.mockClear();
});
afterEach(() => jest.useRealTimers());

test('takes one out, leaves its place empty, and puts it back when the room is pressed', async () => {
  await render(<Shelf />);
  expect(dialog()).toBeNull();
  await fireEvent.press(screen.getByTestId('a'));
  await pass(1000);
  expect(dialog()?.props).toMatchObject({ role: 'dialog', accessibilityViewIsModal: true });
  expect([opacity('a'), opacity('b')]).toEqual([0, 1]);
  await fireEvent.press(screen.getByLabelText('Put it back'));
  await pass(1000);
  expect(dialog()).toBeNull();
  expect(opacity('a')).toBe(1);
});

test('gives the front no more room than there is', async () => {
  await render(<Shelf />);
  await fireEvent.press(screen.getByTestId('a'));
  await pass(1000);
  const { height } = require('react-native').Dimensions.get('window');
  expect(screen.getByText(`Alpha 300x${height - 47 - 34 - 40}`)).toBeTruthy();
});

test('does what was asked only once it is back in its place', async () => {
  await render(<Shelf />);
  await fireEvent.press(screen.getByTestId('b'));
  await pass(1000);
  await fireEvent.press(screen.getByTestId('front'));
  await pass(50);
  expect(ticked).not.toHaveBeenCalled();
  await pass(1000);
  expect(ticked).toHaveBeenCalledWith('b');
  expect(dialog()).toBeNull();
});

test('the back button puts it back, and is left alone otherwise', async () => {
  const pressed: (() => boolean | null | undefined)[] = [];
  const remove = jest.fn();
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, on) => {
    pressed.push(on as () => boolean);
    return { remove };
  });
  await render(<Shelf />);
  expect(listen).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('a'));
  await pass(1000);
  await act(async () => expect(pressed.at(-1)!()).toBe(true));
  await pass(1000);
  expect(dialog()).toBeNull();
  expect(remove).toHaveBeenCalled();
  listen.mockRestore();
});

test('keeps up with the thing while it is out', async () => {
  const view = await render(<Shelf />);
  await fireEvent.press(screen.getByTestId('a'));
  await pass(1000);
  await view.rerender(<Shelf items={[{ ...tapes[0], ticked: true }, tapes[1]]} />);
  expect(screen.getByText(/^Alpha seen/)).toBeTruthy();
});

test('still opens and closes when nobody can say where it was', async () => {
  await render(<Shelf at={null} />);
  await fireEvent.press(screen.getByTestId('a'));
  await pass(1000);
  expect(dialog()).not.toBeNull();
  await fireEvent.press(screen.getByLabelText('Put it back'));
  await pass(1000);
  expect(dialog()).toBeNull();
});
