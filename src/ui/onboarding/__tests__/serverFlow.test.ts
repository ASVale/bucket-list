import { setBackend } from '@/services/backend';
import { useSession } from '@/state/session';

import { boxes, detour, firstPage, HOME, pathTo, resetFlow, useFlow, type Page } from '../flow';

/** With no server: the real one is switched on in the config. */
jest.mock('@/config/server', () => ({ ...jest.requireActual('@/config/server'), server: null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const at = (status: string, more: object = {}) => useSession.setState({ status, nextStep: null, profile: null, ...more } as never);
beforeEach(() => resetFlow());
afterEach(() => setBackend(null));

describe('with no server', () => {
  it('the pages about Google and invitations are not there', () => {
    expect(firstPage()).toBe('age');
    expect(boxes()[0]).toBe('Email');
    at('signed-out');
    for (const page of ['sign-in', 'signed-in', 'join'] as Page[]) expect(detour(page)).toBe(pathTo('welcome'));
    at('guest');
    for (const page of ['sign-in', 'signed-in', 'join'] as Page[]) expect(detour(page)).toBe(HOME);
  });
});

describe('with a server', () => {
  beforeEach(() => setBackend({ auth: { google: {} } } as never));

  it('signing in comes first, and the pages about codes are not there', () => {
    expect(firstPage()).toBe('sign-in');
    expect(boxes()[0]).toBe('Google');
    for (const status of ['signed-out', 'guest']) {
      at(status);
      expect(detour('sign-in')).toBeNull();
      expect(detour('join')).toBeNull();
      expect(detour('signed-in')).toBeNull();
      for (const page of ['age', 'email', 'code', 'username', 'avatar', 'starter'] as Page[]) {
        expect(detour(page)).toBe(pathTo(status === 'guest' ? 'sign-in' : 'welcome'));
      }
    }
  });

  it('nobody gets past the question of age without answering it', () => {
    at('onboarding', { nextStep: 'username' });
    for (const page of ['welcome', 'sign-in', 'email', 'username'] as Page[]) expect(detour(page)).toBe(pathTo('age'));
    expect(detour('age')).toBeNull();
    useFlow.setState({ ofAge: true });
    expect(detour('username')).toBeNull();
    expect(detour('age')).toBe(pathTo('username'));
    expect(detour('welcome')).toBe(pathTo('username'));
  });

  it('a member is taken home, unless they are finishing what they began', () => {
    at('signed-in');
    for (const page of ['welcome', 'sign-in', 'age', 'starter'] as Page[]) expect(detour(page)).toBe(HOME);
    useFlow.setState({ running: true });
    expect(detour('starter')).toBeNull();
    expect(detour('sign-in')).toBe(HOME);
  });
});
