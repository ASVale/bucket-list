import { loadData } from '@shopify/react-native-skia';
import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useSharedFont, useSharedTypeface } from '../typeface';

jest.mock('@shopify/react-native-skia', () => ({
  loadData: jest.fn(),
  Skia: { Typeface: {}, Font: (face: string, size: number) => `${face} ${size}` },
}));
const reading = loadData as jest.Mock;

function Sign({ source }: { source: string }) {
  return <Text testID="face">{String(useSharedTypeface(source))}</Text>;
}
function Label({ source }: { source: string }) {
  return <Text testID="font">{String(useSharedFont(source, 11))}</Text>;
}

beforeEach(() => void reading.mockReset());

it('reads a file once, however many use it and however often', async () => {
  reading.mockResolvedValue('Mono');
  const first = await render(<><Sign source="mono.ttf" /><Label source="mono.ttf" /></>);
  await act(async () => {});
  expect(first.getByTestId('face')).toHaveTextContent('Mono');
  expect(first.getByTestId('font')).toHaveTextContent('Mono 11');
  await first.unmount();
  const second = await render(<Sign source="mono.ttf" />);
  await act(async () => {});
  expect(second.getByTestId('face')).toHaveTextContent('Mono');
  expect(reading).toHaveBeenCalledTimes(1);
});

it('tries again after a failure', async () => {
  reading.mockRejectedValueOnce(new Error('offline')).mockResolvedValue('Serif');
  const first = await render(<Sign source="serif.ttf" />);
  await act(async () => {});
  expect(first.getByTestId('face')).toHaveTextContent('null');
  await first.unmount();
  const second = await render(<Sign source="serif.ttf" />);
  await act(async () => {});
  expect(second.getByTestId('face')).toHaveTextContent('Serif');
});
