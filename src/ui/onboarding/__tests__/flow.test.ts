import { validateUsername } from '@/core';
import { useSession } from '@/state/session';

import { detour, HOME, pathTo, resetFlow, useFlow } from '../flow';
import { spread } from '../spread';
import { usernameIdeas } from '../usernameIdeas';

/** With no server: the real one is switched on in the config. */
jest.mock('@/config/server', () => ({ ...jest.requireActual('@/config/server'), server: null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('usernameIdeas', () => {
  it('starts from the name and only offers what is allowed', () => {
    const ideas = usernameIdeas('Zoë O’Hara');
    expect(ideas[0]).toBe('zoe_ohara');
    for (const idea of ideas) expect(validateUsername(idea).ok).toBe(true);
    expect(new Set(ideas).size).toBe(ideas.length);
  });

  it('still has something for a name in another alphabet, or none', () => {
    expect(usernameIdeas('').length).toBeGreaterThan(2);
    expect(usernameIdeas('李雷').length).toBeGreaterThan(2);
  });
});

describe('spread', () => {
  it('takes turns between interests and loses nothing', () => {
    const lists = ['films', 'films', 'football', 'films', 'books'].map((id, n) => ({ n, interests: [id] }));
    expect(spread(lists, ['films', 'football']).map((list) => list.n)).toEqual([0, 2, 1, 3, 4]);
  });
});

describe('detour', () => {
  beforeEach(() => {
    resetFlow();
    useSession.setState({ status: 'signed-out', nextStep: null });
  });

  it('asks about age before taking an email address', () => {
    expect(detour('email')).toBe(pathTo('age'));
    expect(detour('code')).toBe(pathTo('age'));
    useFlow.setState({ ofAge: true });
    expect(detour('email')).toBeNull();
    expect(detour('code')).toBe(pathTo('email'));
  });

  it('picks sign-up up where it was left', () => {
    useSession.setState({ status: 'onboarding', nextStep: 'interests' });
    expect(detour('welcome')).toBe(pathTo('interests'));
    useSession.setState({ nextStep: 'age' });
    expect(detour('email')).toBe(pathTo('username'));
  });

  it('sends members home, unless they are still finishing', () => {
    useSession.setState({ status: 'signed-in' });
    expect(detour('starter')).toBe(HOME);
    useFlow.setState({ running: true });
    expect(detour('starter')).toBeNull();
  });
});
