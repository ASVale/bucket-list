import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderHook } from '@testing-library/react-native';

import { DEFAULT_AVATAR } from '@/core/rewards';
import { setBackend } from '@/services/backend';
import { good, setUp, type Setup } from '@/services/backend/testing';
import { useWear } from '@/ui/rewards/wear';

import { myAvatar, useMyAvatar } from '../myLook';
import { useRewardsStore } from '../rewards';
import { useSession } from '../session';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const s = () => useSession.getState();
let t: Setup;

const shown = async () => {
  const { result } = await renderHook(() => useMyAvatar());
  expect(myAvatar()).toBe(result.current);
  return result.current;
};
const wear = async (id: string) => {
  const { result } = await renderHook(() => useWear());
  expect(await result.current({ kind: 'avatar', id })).toBeNull();
};

/** Closed and opened again: both stores come back from what was saved. */
async function reopen() {
  const kept = await AsyncStorage.getItem('bucket-list/rewards');
  t = { ...t, backend: t.reopen() };
  setBackend(t.backend);
  useSession.setState({ status: 'loading', session: null, profile: null });
  useRewardsStore.setState({ avatarId: DEFAULT_AVATAR });
  if (kept) await AsyncStorage.setItem('bucket-list/rewards', kept);
  await useRewardsStore.persist.rehydrate();
  await s().start();
}

async function signUp(avatarId: string) {
  await good(s().requestCode('alex@example.com'));
  await good(s().verifyCode('alex@example.com', t.backend.demoInbox()!.code));
  await good(s().chooseUsername('alex_t', 'Alex'));
  await good(s().confirmAge());
  await good(s().chooseAvatar(avatarId));
  s().finishStep('interests');
  s().finishStep('starter');
}

beforeEach(async () => {
  await AsyncStorage.clear();
  t = setUp();
  setBackend(t.backend);
  useRewardsStore.setState({ avatarId: DEFAULT_AVATAR });
  useSession.setState({ status: 'loading', session: null, profile: null, passed: null });
  await s().start();
});
afterEach(async () => {
  await s().signOut();
});

it('wears the avatar chosen at sign-up, and still does after a reload', async () => {
  expect(await shown()).toBe(DEFAULT_AVATAR);
  await signUp('fox-in-wellies');
  expect(s().status).toBe('signed-in');
  expect(await shown()).toBe('fox-in-wellies');
  await reopen();
  expect(await shown()).toBe('fox-in-wellies');
});

it('wears what a member puts on later, on the profile friends see too', async () => {
  await signUp('fox-in-wellies');
  await wear('otter-in-bobble-hat');
  expect(await shown()).toBe('otter-in-bobble-hat');
  expect(s().profile?.avatarId).toBe('otter-in-bobble-hat');
  await reopen();
  expect(await shown()).toBe('otter-in-bobble-hat');
});

it('keeps a guest’s choice after a reload, and when they sign up', async () => {
  await good(s().continueAsGuest());
  await wear('fox-in-wellies');
  expect(await shown()).toBe('fox-in-wellies');
  await reopen();
  expect(s().status).toBe('guest');
  expect(await shown()).toBe('fox-in-wellies');
  await good(s().requestCode('alex@example.com'));
  await good(s().verifyCode('alex@example.com', t.backend.demoInbox()!.code));
  expect(await shown()).toBe('fox-in-wellies');
});

it('falls back to what is kept on the device when there is no profile', async () => {
  useRewardsStore.setState({ avatarId: 'fox-in-wellies' });
  expect(await shown()).toBe('fox-in-wellies');
});
