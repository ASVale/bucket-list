import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';

import { opens, useModal } from '../useModal';

const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
beforeEach(() => {
  jest.useFakeTimers();
  focus.mockClear();
});
afterEach(() => jest.useRealTimers());

function Slip({ name, onClose, onNext }: { name: string; onClose(): void; onNext?(): void }) {
  const modal = useModal(onClose);
  return (
    <View {...modal} testID={name} aria-label={name}>
      <Pressable testID={`${name}-next`} onPress={onNext}><Text>Next</Text></Pressable>
    </View>
  );
}
function Page() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View>
      <Pressable testID="opener" onPress={(event) => { opens(event); setOpen('one'); }}><Text>Open</Text></Pressable>
      {open === 'one' ? <Slip key="one" name="one" onClose={() => setOpen(null)} onNext={() => setOpen('two')} /> : null}
      {open === 'two' ? <Slip key="two" name="two" onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
const opener = { currentTarget: { id: 'opener' } };
const heldTo = () => focus.mock.calls.map(([node]) => (node as unknown as { id?: string }).id);

it('is a dialog that a scrub closes, and the focus goes in and comes back to what opened it', async () => {
  await render(<Page />);
  await fireEvent.press(screen.getByTestId('opener'), opener);
  const slip = screen.getByTestId('one');
  expect(slip.props).toMatchObject({ role: 'dialog', accessibilityViewIsModal: true });
  expect(focus).toHaveBeenCalledTimes(1);
  await fireEvent(slip, 'accessibilityEscape');
  expect(screen.queryByTestId('one')).toBeNull();
  jest.runAllTimers();
  expect(heldTo().at(-1)).toBe('opener');
});

it('one that takes the place of another keeps the focus, and has the first one’s way back', async () => {
  await render(<Page />);
  await fireEvent.press(screen.getByTestId('opener'), opener);
  await fireEvent.press(screen.getByTestId('one-next'));
  jest.runAllTimers();
  expect(screen.getByTestId('two')).toBeTruthy();
  expect(heldTo()).not.toContain('opener');
  await fireEvent(screen.getByTestId('two'), 'accessibilityEscape');
  jest.runAllTimers();
  expect(heldTo().at(-1)).toBe('opener');
});

it('keeps a screen reader to it only while it is open, and not where something beside it goes with it', async () => {
  const Box = (props: { open?: boolean; alone?: boolean }) => <View {...useModal(() => {}, props)} testID="box" />;
  const { rerender } = await render(<Box />);
  const kept = () => [screen.getByTestId('box').props.accessibilityViewIsModal, screen.getByTestId('box').props['aria-modal']];
  expect(kept()).toEqual([true, true]);
  await rerender(<Box alone={false} />);
  expect(kept()).toEqual([false, false]);
  await rerender(<Box open={false} />);
  expect(kept()).toEqual([false, false]);
});
