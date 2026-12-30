import { router } from 'expo-router';

import { entryFor, mayDraw } from '../entry';
import { openOnList } from '../openOnList';
import { presentationOf, screenOptionsFor } from '../screens';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

describe('entryFor', () => {
  it('waits until it is known who is here', () => {
    expect(entryFor('loading', ['(tabs)'])).toBeNull();
  });
  it('sends anyone without an account, or halfway through making one, to the welcome page', () => {
    for (const status of ['signed-out', 'onboarding'] as const) {
      expect(entryFor(status, ['(tabs)'])).toBe('/(onboarding)/welcome');
      expect(entryFor(status, ['list', '[id]'])).toBe('/(onboarding)/welcome');
      expect(entryFor(status, ['settings'])).toBe('/(onboarding)/welcome');
      expect(entryFor(status, ['(onboarding)', 'email'])).toBeNull();
    }
  });
  it('lets anyone read the terms and the privacy policy', () => {
    for (const status of ['signed-out', 'onboarding', 'guest', 'signed-in'] as const) {
      expect(entryFor(status, ['settings', 'terms'])).toBeNull();
      expect(entryFor(status, ['settings', 'privacy-policy'])).toBeNull();
    }
  });
  it('leaves guests and members where they are', () => {
    for (const status of ['guest', 'signed-in'] as const) {
      expect(entryFor(status, ['(tabs)'])).toBeNull();
      expect(entryFor(status, ['(onboarding)', 'email'])).toBeNull();
    }
  });
});

describe('developer pages', () => {
  const dev = globalThis as unknown as { __DEV__: boolean };
  afterEach(() => {
    dev.__DEV__ = true;
  });
  it('are open to all in development and to nobody signed out in a release', () => {
    expect(entryFor('signed-out', ['dev', 'avatars'])).toBeNull();
    dev.__DEV__ = false;
    expect(entryFor('signed-out', ['dev', 'avatars'])).toBe('/(onboarding)/welcome');
    expect(mayDraw('signed-out', 'dev/avatars', [])).toBe(false);
  });
});

describe('mayDraw', () => {
  const PRIVATE = ['(tabs)', 'list/[id]', 'me/year', 'settings', 'new', 'user/[id]/index'];
  it('draws nothing before it is known who is here', () => {
    for (const name of [...PRIVATE, '(onboarding)', 'settings/terms']) expect(mayDraw('loading', name, [])).toBe(false);
  });
  it('draws no private screen for anyone signed out or halfway in', () => {
    for (const status of ['signed-out', 'onboarding'] as const) {
      for (const name of PRIVATE) expect(mayDraw(status, name, [])).toBe(false);
      expect(mayDraw(status, '(onboarding)', [])).toBe(true);
    }
  });
  it('draws the terms, inside settings, and no other page there', () => {
    expect(mayDraw('signed-out', 'settings', ['settings', 'terms'])).toBe(true);
    expect(mayDraw('signed-out', 'settings', ['settings', 'privacy-policy'])).toBe(true);
    expect(mayDraw('signed-out', 'settings', ['settings', 'export'])).toBe(false);
    expect(mayDraw('signed-out', '(tabs)', ['settings', 'terms'])).toBe(false);
  });
  it('draws everything for guests and members', () => {
    for (const name of PRIVATE) expect(mayDraw('guest', name, []) && mayDraw('signed-in', name, [])).toBe(true);
  });
});

describe('openOnList', () => {
  it('escapes both ids', () => {
    openOnList('a/../settings', 'x?y#z');
    expect(router.push).toHaveBeenLastCalledWith('/list/a%2F..%2Fsettings/item/x%3Fy%23z', { withAnchor: true });
    openOnList('a/b');
    expect(router.push).toHaveBeenLastCalledWith('/list/a%2Fb');
  });
});

describe('screens', () => {
  it('knows sheets, modals, lists and pages by name', () => {
    expect(presentationOf('item/[itemId]')).toBe('sheet');
    expect(presentationOf('me/avatar/index')).toBe('sheet');
    expect(presentationOf('new')).toBe('modal');
    expect(presentationOf('import')).toBe('modal');
    expect(presentationOf('list/[id]')).toBe('list');
    expect(presentationOf('me/trophies/[id]')).toBe('page');
  });
  it('uses the system sheet on a device and a see-through screen in a browser', () => {
    expect(screenOptionsFor('friends/add', { os: 'ios', regular: true }).presentation).toBe('formSheet');
    expect(screenOptionsFor('friends/add', { os: 'web', regular: true }).presentation).toBe('transparentModal');
  });
});
