/** The invitation in an address: kept, then taken out of it. In a real browser: docs/server-setup.md, "Try these". */
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { setBackend } from '@/services/backend';
import { useSession } from '@/state/session';

import { ANSWER } from '../flow';
import { JoinStep } from '../JoinStep';

const mockLog: string[] = [];
let mockParams: Record<string, string | undefined> = {};
const mockRouter = {
  replace: (to: string) => void mockLog.push(`go ${to}`),
  setParams: (next: Record<string, string | undefined>) => {
    mockLog.push('router told');
    mockParams = { ...mockParams, ...next };
  },
};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/services/backend/supabase/address', () => ({
  ...jest.requireActual('@/services/backend/supabase/address'),
  cleanAddress: () => void mockLog.push('address cleaned'),
}));
jest.mock('../../brand/BucketLoad', () => ({ BucketLoad: () => null }));
jest.mock('../SignInStep', () => ({ SignInStep: ({ code }: { code?: string | null }) => <MockCode code={code} /> }));
const MockCode = ({ code }: { code?: string | null }) => <Text testID="code">{String(code)}</Text>;

const CODE = '0123456789abcdef0123456789abcdef01234567';
const OTHER = CODE.replace(/^0/, 'f');
const shown = () => screen.getByTestId('code').props.children as string;

beforeEach(() => {
  mockLog.length = 0;
  setBackend({ auth: { google: {}, invitations: { hold: async (code: string) => void mockLog.push(`held ${code}`) } } } as never);
  useSession.setState({ status: 'signed-out' });
});

const open = async (hash: string | undefined) => {
  mockParams = { '#': hash };
  const page = await render(<JoinStep />);
  await act(async () => {});
  await page.rerender(<JoinStep />);
  await act(async () => {});
  return page;
};

it('is kept before the address is cleaned, and the page still has it', async () => {
  const page = await open(CODE);
  expect(mockLog.slice(0, 3)).toEqual([`held ${CODE}`, 'address cleaned', 'router told']);
  expect(mockParams['#']).toBeUndefined();
  expect(shown()).toBe(CODE);
  // The same link again in the same tab, and then another.
  for (const next of [CODE, OTHER]) {
    mockLog.length = 0;
    mockParams = { '#': next };
    await page.rerender(<JoinStep />);
    await act(async () => {});
    await page.rerender(<JoinStep />);
    expect(mockLog.slice(0, 3)).toEqual([`held ${next}`, 'address cleaned', 'router told']);
    expect(shown()).toBe(next);
  }
});

it('is said to be a bad one when it is not whole, and nothing is kept', async () => {
  await open(CODE.slice(1));
  expect(mockLog.filter((one) => one.startsWith('held'))).toEqual([]);
  expect(mockParams['#']).toBeUndefined();
  expect(shown()).toBe('null');
});

it('is left to the one that was kept when the address has none, as after a reload', async () => {
  await open(undefined);
  expect(mockLog).toEqual([]);
  expect(shown()).toBe('undefined');
});

it('is kept and answered among friends by somebody who has an account', async () => {
  useSession.setState({ status: 'signed-in' });
  await open(CODE);
  expect(mockLog.slice(0, 2)).toEqual([`held ${CODE}`, `go ${ANSWER}`]);
});
