import { frontTab } from '../front';
import { hasBar, ownerOf } from '../screens';

jest.mock('expo-router', () => ({ useRootNavigationState: jest.fn() }));

describe('hasBar', () => {
  it.each([
    '(tabs)', '(tabs)/friends', 'group/[id]', 'group/[id]/list/[listId]', 'user/[id]/index', 'list/[id]', 'list/[id]/settings',
    'list/[id]/item/[itemId]', 'list/[id]/recipe/[itemId]/cook', 'community/[id]', 'settings/privacy', 'me/calendar', 'memories',
    'new', 'import', 'letterboxd', 'premium', 'friends/add',
  ])('is so for %s', (name) => expect(hasBar(name)).toBe(true));

  it.each([
    '(onboarding)', '(onboarding)/welcome', 'wrapped', 'group/[id]/wrapped', 'me/sample',
    'list/[id]/picture/[itemId]', 'list/[id]/picture/[itemId]/index', 'list/[id]/picture/[itemId]/view', 'dev/[formId]',
  ])('is not so for %s', (name) => expect(hasBar(name)).toBe(false));
});

it('knows whose a page is', () => {
  expect(['list/[id]', 'new', 'group/[id]/index', 'user/[id]/index', 'friends/add', 'community/shelf/[key]', 'me/titles', 'settings'].map(ownerOf))
    .toEqual(['index', 'index', 'friends', 'friends', 'friends', 'discover', 'me', 'me']);
});

describe('frontTab', () => {
  const tabs = (name: string, key = 'tabs') => ({ key, name: '(tabs)', state: { index: 0, routes: [{ name }] } });
  const page = (name: string, key = name) => ({ key, name });
  const at = (...routes: { key: string; name: string }[]) => ({ index: routes.length - 1, routes });

  it('stays at the tab a page was opened from', () => {
    const front = frontTab();
    expect(front(at(tabs('friends')))).toBe('friends');
    expect(front(at(tabs('friends'), page('group/[id]/index')))).toBe('friends');
    expect(front(at(tabs('friends'), page('group/[id]/index'), page('list/[id]')))).toBe('friends');
    expect(front(at(tabs('me')))).toBe('me');
    expect(front(at(tabs('me'), page('list/[id]')))).toBe('me');
  });

  it('goes by the address where nobody has been in the tab behind', () => {
    const front = frontTab();
    const landed = at(tabs('index'), page('group/[id]/index'));
    expect(front(landed)).toBe('friends');
    // One opened from there, and one put in its place.
    expect(front(at(tabs('index'), page('group/[id]/index'), page('list/[id]')))).toBe('friends');
    expect(front(at(tabs('index'), page('user/[id]/index')))).toBe('friends');
    // Home and, by the browser, back again.
    expect(front(at(tabs('index')))).toBe('index');
    expect(front(landed)).toBe('friends');
  });

  it('takes the nearest tabs, or the address where there are none', () => {
    const front = frontTab();
    front(at(tabs('index')));
    expect(front(at(tabs('index'), page('new'), tabs('discover', 'second')))).toBe('discover');
    expect(front(at(page('settings')))).toBe('me');
    expect(front(undefined)).toBe('index');
  });

  it('looks inside the root, and not at screens got ready ahead of time', () => {
    const inside = { index: 0, routes: [tabs('me'), page('list/[id]')] };
    expect(frontTab()({ index: 0, routes: [{ name: '__root', state: inside }] })).toBe('me');
  });
});
