import { getBackend, onErase } from '@/services/backend';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';

import { deleteAccount, eraseDevice, signOut } from '../data/erase';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const FAILED = { ok: false, error: { kind: 'failed' } };
let stuck: boolean;
let stop: () => void;
beforeEach(async () => {
  stuck = true;
  stop = onErase(async () => {
    if (stuck) throw new Error('The kept pictures could not be cleared');
  });
  expect((await getBackend().auth.continueAsGuest()).ok).toBe(true);
  await useSession.getState().start();
});
afterEach(() => stop());

test.each([
  ['deleting the account', deleteAccount],
  ['erasing the device', eraseDevice],
  ['signing out and removing the lists', () => signOut('remove')],
])('%s says so when the kept pictures would not go, and can be tried again', async (_what, run) => {
  expect(await run()).toEqual(FAILED);
  stuck = false;
  expect(await run()).toEqual({ ok: true, value: null });
});

test('signing out leaves everything as it was when they would not go, and does not look when the lists stay', async () => {
  const lists = useStore.getState().order.length;
  expect(lists).toBeGreaterThan(0);
  expect(await signOut('remove')).toEqual(FAILED);
  expect(await getBackend().auth.currentSession()).toMatchObject({ ok: true, value: expect.anything() });
  expect(useStore.getState().order).toHaveLength(lists);
  expect((await signOut('keep')).ok).toBe(true);
  expect(await getBackend().auth.currentSession()).toEqual({ ok: true, value: null });
});
