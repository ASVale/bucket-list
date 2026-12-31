import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ZONE } from '@/core/wrapped/__fixtures__/people';
import { seasonOf } from '@/core/wrapped/season';

import SampleRoute from '../../../app/me/sample';
import { entryOf } from '../entry/entry';

let mockThings = 0;
const mockEntry = () => entryOf({ season: seasonOf(new Date('2026-12-30T12:00:00.000Z'), ZONE), years: [2026] }, { 2026: mockThings });
const mockShow = (text: string) => <Text>{text}</Text>;

jest.mock('expo-router', () => ({ Redirect: ({ href }: { href: string }) => mockShow(`to ${href}`), useRouter: () => ({}) }));
jest.mock('@/state/store', () => ({ useStore: () => true }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true }));
jest.mock('../entry/useEntry', () => ({ useEntry: () => mockEntry() }));
jest.mock('../SampleStory', () => ({ SampleStory: ({ year }: { year: number }) => mockShow(`sample ${year}`) }));

it('plays the sample at its address, or goes to their own year once there is one', async () => {
  const { rerender } = await render(<SampleRoute />);
  expect(screen.getByText('sample 2026')).toBeTruthy();
  mockThings = 1;
  await rerender(<SampleRoute />);
  expect(screen.getByText('to /wrapped')).toBeTruthy();
});
