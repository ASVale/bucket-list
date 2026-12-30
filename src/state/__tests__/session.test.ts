import AsyncStorage from '@react-native-async-storage/async-storage';

import { PRIVACY_NOTICE_VERSION } from '@/core';
import { setBackend } from '@/services/backend';
import { socialCache } from '@/services/backend/cache';
import { good, MINUTE, setUp, type Setup } from '@/services/backend/testing';

import { SESSION_STORAGE_KEY, useSession } from '../session';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const EMAIL = 'alex@example.com';
const s = () => useSession.getState();
let t: Setup;

/** The same device, with the app closed and opened again. */
async function reopen() {
  const saved = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
  t = { ...t, backend: t.reopen() };
  setBackend(t.backend);
  useSession.setState({ status: 'loading', session: null, profile: null, passed: null });
  // Resetting the store above saved its empty state over the real one.
  if (saved === null) await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
  else await AsyncStorage.setItem(SESSION_STORAGE_KEY, saved);
  await useSession.persist.rehydrate();
  await s().start();
}

async function signIn() {
  await good(s().requestCode(EMAIL));
  return good(s().verifyCode(EMAIL, t.backend.demoInbox()!.code));
}

async function finish() {
  await signIn();
  await good(s().chooseUsername('alex_t', 'Alex'));
  await good(s().confirmAge());
  await good(s().chooseAvatar('fox-in-wellies'));
  await good(s().chooseInterests(['films']));
  s().finishStep('starter');
}

beforeEach(async () => {
  await AsyncStorage.clear();
  t = setUp();
  setBackend(t.backend);
  useSession.setState({ status: 'loading', session: null, profile: null, passed: null });
  await s().start();
});
afterEach(async () => {
  // Stops listening to the backend.
  await s().signOut();
});

it('starts signed out on a new device', () => {
  expect(s()).toMatchObject({ status: 'signed-out', session: null, nextStep: null });
});

it('walks through onboarding one step at a time', async () => {
  await signIn();
  const steps = [s().nextStep];
  expect(s().status).toBe('onboarding');
  await good(s().chooseUsername('alex_t', 'Alex'));
  steps.push(s().nextStep);
  await good(s().confirmAge());
  steps.push(s().nextStep);
  s().finishStep('avatar');
  steps.push(s().nextStep);
  await good(s().chooseInterests([]));
  steps.push(s().nextStep);
  s().finishStep('starter');
  expect(steps).toEqual(['username', 'age', 'avatar', 'interests', 'starter']);
  expect(s()).toMatchObject({ status: 'signed-in', nextStep: null, profile: { username: 'alex_t' } });
});

it('stays on a step that was refused, and says why', async () => {
  await signIn();
  expect(await s().chooseUsername('rachel_m', 'Alex')).toEqual({
    ok: false, error: { kind: 'invalid', fields: { username: 'taken' } },
  });
  expect(s().nextStep).toBe('username');
});

it('carries on where it was after the app is closed', async () => {
  await signIn();
  await good(s().chooseUsername('alex_t', 'Alex'));
  await good(s().confirmAge());
  await good(s().chooseAvatar('fox-in-wellies'));
  await reopen();
  expect(s()).toMatchObject({ status: 'onboarding', nextStep: 'interests' });
});

it('forgets an unfinished sign-up, then lets them carry on as a guest', async () => {
  await signIn();
  await good(s().chooseUsername('young_one', 'Robin'));
  await good(s().abandonSignUp());
  expect(s()).toMatchObject({ status: 'signed-out', session: null, profile: null, passed: null });
  await good(s().continueAsGuest());
  expect(s()).toMatchObject({ status: 'guest', profile: { username: null, displayName: '' } });
  await good(s().abandonSignUp());
  expect(s().status).toBe('guest');
});

it('keeps a finished account when asked to abandon it', async () => {
  await finish();
  expect((await s().abandonSignUp()).ok).toBe(false);
  expect(s().status).toBe('signed-in');
});

it('does not ask someone who comes back to do it all again', async () => {
  await finish();
  await good(s().signOut());
  expect(s()).toMatchObject({ status: 'signed-out', profile: null, session: null });
  await AsyncStorage.clear();
  t.clock.now += MINUTE;
  await signIn();
  expect(s().status).toBe('signed-in');
});

it('lets a guest in, and keeps their choices when they sign up', async () => {
  await good(s().continueAsGuest());
  expect(s().status).toBe('guest');
  await good(s().chooseAvatar('fox-in-wellies'));
  await reopen();
  expect(s()).toMatchObject({ status: 'guest', profile: { avatarId: 'fox-in-wellies' } });
  await signIn();
  expect(s().onboarding).toMatchObject({ avatar: true, interests: false });
  expect(s().nextStep).toBe('username');
});

it('knows when the privacy notice has changed since they last saw it', async () => {
  /** As if they had last seen this one. */
  const lastSaw = async (version: string) => {
    const key = 'bucket-list/backend';
    t.storage.data.set(key, t.storage.data.get(key)!.replace(/"privacyVersion":"[^"]*"/, `"privacyVersion":"${version}"`));
    await reopen();
  };
  await signIn();
  await good(s().chooseUsername('alex_t', 'Alex'));
  expect(s().noticeChanged).toBe(false); // still signing up
  await good(s().confirmAge());
  (['avatar', 'interests', 'starter'] as const).forEach((step) => s().finishStep(step));
  expect(s()).toMatchObject({ status: 'signed-in', noticeChanged: false });

  await lastSaw('draft-2026-12-29');
  expect(s().noticeChanged).toBe(true);
  await reopen();
  expect(s().noticeChanged).toBe(true);
  await good(s().acknowledgeNotice());
  expect(s()).toMatchObject({ noticeChanged: false, profile: { privacyVersion: PRIVACY_NOTICE_VERSION } });
  await reopen();
  expect(s().noticeChanged).toBe(false);

  // Seen already on a device with a newer copy of the app.
  await lastSaw('v1-2099-01-01');
  expect(s().noticeChanged).toBe(false);
  await good(s().signOut());
  await good(s().continueAsGuest());
  expect(s().noticeChanged).toBe(false);
});

it('says when it cannot start, and can try again', async () => {
  let offline = true;
  t = setUp({ isOffline: () => offline });
  setBackend(t.backend);
  useSession.setState({ status: 'loading' });
  await s().start();
  expect(s()).toMatchObject({ status: 'loading', startError: { kind: 'offline' } });
  offline = false;
  await s().start();
  expect(s()).toMatchObject({ status: 'signed-out', startError: null });
});

it('forgets what was on screen when the person changes', async () => {
  await finish();
  await socialCache.load('friends/list', async () => ({ ok: true, value: ['private'] }));
  await good(s().signOut());
  expect(socialCache.read('friends/list').data).toBeUndefined();
});

it('saves nothing personal', async () => {
  await finish();
  const saved = (await AsyncStorage.getItem(SESSION_STORAGE_KEY))!;
  for (const personal of ['alex', 'example.com', 'Alex', 'films']) expect(saved).not.toContain(personal);
});

it('deletes the account and everything it had saved', async () => {
  await finish();
  await good(s().deleteAccount());
  expect(s()).toMatchObject({ status: 'signed-out', profile: null, session: null, passed: null });
  expect(await AsyncStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  expect(t.storage.data.size).toBe(0);
  await reopen();
  expect(s().status).toBe('signed-out');
});

it('stops reminders when signing out, from whichever screen', async () => {
  const stopReminders = jest.fn(async () => {});
  t = setUp({ stopReminders });
  setBackend(t.backend);
  await finish();
  await good(s().signOut());
  expect(stopReminders).toHaveBeenCalledTimes(1);
  expect(s().status).toBe('signed-out');
});

it('can erase the device when what is saved is too damaged to say who is signed in', async () => {
  await finish();
  t.storage.data.set('bucket-list/backend', '{"half');
  await reopen();
  expect(s().status).toBe('signed-out');
  expect((await s().deleteAccount()).ok).toBe(false);
  await good(s().eraseDevice());
  expect(t.storage.data.size).toBe(0);
  expect(await AsyncStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
});
