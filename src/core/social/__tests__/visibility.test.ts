import {
  canBeDiscovered,
  canSeeActivity,
  canSeeCard,
  canSeeComment,
  canSeeGroup,
  canSeeProfile,
  canSeeTracker,
  canTellGroups,
  DEFAULT_PRIVACY,
  isOpenToOthers,
  type ListVisibility,
  type ProfileVisibility,
  type Relationship,
} from '../visibility';

const choices = (profileVisibility: ProfileVisibility, shareActivity = true) => ({
  profileVisibility,
  shareActivity,
});

it('starts private with activity off', () => {
  expect(DEFAULT_PRIVACY).toEqual({ profileVisibility: 'private', shareActivity: false });
});

describe('profiles', () => {
  // Rows: who is looking. Columns: private, friends, public.
  it.each<[Relationship, boolean, boolean, boolean]>([
    ['self', true, true, true],
    ['friend', false, true, true],
    ['stranger', false, false, true],
    ['blocked', false, false, false],
  ])('%s sees private %s, friends %s, public %s', (relationship, ...expected) => {
    const seen = (['private', 'friends', 'public'] as const).map((v) =>
      canSeeProfile({ relationship }, choices(v)),
    );
    expect(seen).toEqual(expected);
  });

  it('shows the name card to anyone who is not blocked', () => {
    expect(canSeeCard({ relationship: 'stranger' })).toBe(true);
    expect(canSeeCard({ relationship: 'blocked' })).toBe(false);
  });

  it('keeps private and blocked people out of search and suggestions', () => {
    expect(canBeDiscovered({ relationship: 'stranger' }, choices('friends'))).toBe(true);
    expect(canBeDiscovered({ relationship: 'stranger' }, choices('private'))).toBe(false);
    expect(canBeDiscovered({ relationship: 'blocked' }, choices('public'))).toBe(false);
  });
});

it('shows nothing for a setting it does not know', () => {
  const odd = choices('nonsense' as ProfileVisibility);
  expect(canSeeProfile({ relationship: 'friend' }, odd)).toBe(false);
  expect(canBeDiscovered({ relationship: 'stranger' }, odd)).toBe(false);
  expect(canSeeTracker({ relationship: 'friend' }, 'nonsense' as ListVisibility)).toBe(false);
  expect(canSeeActivity({ relationship: 'friend' }, choices('public', 'no' as unknown as boolean))).toBe(false);
});

describe('lists', () => {
  // Columns: private, friends, group, public.
  it.each<[string, Relationship, boolean, boolean[]]>([
    ['self', 'self', false, [true, true, true, true]],
    ['a friend', 'friend', false, [false, true, false, true]],
    ['a friend in the group', 'friend', true, [false, true, true, true]],
    ['a stranger', 'stranger', false, [false, false, false, true]],
    ['a stranger in the group', 'stranger', true, [false, false, true, true]],
    ['someone blocked, even in the group', 'blocked', true, [false, false, false, false]],
  ])('%s', (_who, relationship, inGroup, expected) => {
    const all: ListVisibility[] = ['private', 'friends', 'group', 'public'];
    expect(all.map((v) => canSeeTracker({ relationship, inGroup }, v))).toEqual(expected);
  });

  it('shows a group to its members only', () => {
    expect(canSeeGroup(true)).toBe(true);
    expect(canSeeGroup(false)).toBe(false);
  });
});

describe('activity', () => {
  it('needs sharing to be on, the profile visible and the list visible', () => {
    const friend = { relationship: 'friend' } as const;
    expect(canSeeActivity(friend, choices('friends'), 'friends')).toBe(true);
    expect(canSeeActivity(friend, choices('friends', false), 'friends')).toBe(false);
    expect(canSeeActivity(friend, choices('private'), 'friends')).toBe(false);
    expect(canSeeActivity(friend, choices('friends'), 'private')).toBe(false);
    expect(canSeeActivity(friend, choices('friends'))).toBe(true);
  });

  it('is always visible to its owner and never to someone blocked', () => {
    expect(canSeeActivity({ relationship: 'self' }, choices('private', false), 'private')).toBe(true);
    expect(canSeeActivity({ relationship: 'blocked' }, choices('public'), 'public')).toBe(false);
  });
});

it('hides comments by blocked people and on hidden things', () => {
  expect(canSeeComment({ relationship: 'stranger' }, true)).toBe(true);
  expect(canSeeComment({ relationship: 'blocked' }, true)).toBe(false);
  expect(canSeeComment({ relationship: 'friend' }, false)).toBe(false);
});

it('a list for groups tells them of it, and opens to nobody', () => {
  const all: (ListVisibility | undefined)[] = ['private', 'groups', 'friends', 'public', 'group', undefined, 'all' as ListVisibility];
  expect(all.map(canTellGroups)).toEqual([false, true, true, true, false, false, false]);
  expect(all.map(isOpenToOthers)).toEqual([false, false, true, true, true, false, false]);
  for (const relationship of ['friend', 'stranger', 'blocked'] as const) {
    expect(canSeeTracker({ relationship, inGroup: true }, 'groups')).toBe(false);
  }
  expect(canSeeTracker({ relationship: 'self' }, 'groups')).toBe(true);
});
