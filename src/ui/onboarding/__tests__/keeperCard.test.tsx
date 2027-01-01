import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { INTERESTS } from '@/core';

import { resetFlow, useFlow } from '../flow';
import { KeeperCard } from '../KeeperCard';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/ui/sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('@/ui/avatars', () => ({ Avatar: () => null }));
jest.mock('../PencilTick', () => ({ PencilTick: () => null }));
jest.mock('../Landing', () => ({ Landing: ({ children }: { children: ReactNode }) => children }));
jest.mock('../InterestSticker', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { InterestSticker: ({ id }: { id: string }) => <Text testID="sticker">{id}</Text> };
});

const ids = INTERESTS.map((interest) => interest.id);
const stickers = () => screen.queryAllByTestId('sticker').map(({ props }) => props.children);

afterEach(() => resetFlow());

describe.each([true, false])('the stickers on the card (small: %s)', (small) => {
  const card = async (picked: string[]) => {
    useFlow.setState({ interests: picked });
    await render(<KeeperCard page="interests" width={340} small={small} />);
  };

  it('are all shown up to four, with no count', async () => {
    await card(ids.slice(0, 4));
    expect(stickers()).toEqual(ids.slice(0, 4));
    expect(screen.queryByText(/^\+\d/)).toBeNull();
  });

  it.each([
    [6, '+2'],
    [16, '+12'],
  ])('are the first four of %i picked and then how many more', async (count, said) => {
    await card(ids.slice(0, count));
    expect(stickers()).toEqual(ids.slice(0, 4));
    expect(screen.getByText(said)).toBeTruthy();
  });
});
