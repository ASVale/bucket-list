/**
 * DEMO ONLY. Never copy this into a backend with real people in it.
 *
 * Gives a new account three friends, two groups, and lists already shared with
 * "Rachel", without asking, so that the demo has something to look at. In the
 * real app defaults are private and sharing is always an explicit choice.
 */
import { stepFriendship } from '@/core';

import { onJoined } from './behaviour';
import type { Engine } from './engine';
import { FIRST_FRIENDS } from './people';
import type { Account } from './state';
import { listsWithRachel, PUB_WALK_GROUP, RACHEL_GROUP, RACHEL_PUBS, WALK_PUBS, type World } from './world';

/**
 * What nobody had to do anything for. It is here to be looked at, so none of it
 * counts towards what the person has earned.
 */
export const DEMO_COMPANY = {
  friendIds: new Set<string>(FIRST_FRIENDS),
  /** Lists already in a group, by group. */
  groupLists: new Map<string, ReadonlySet<string>>([
    [RACHEL_GROUP, new Set([...listsWithRachel, RACHEL_PUBS])], [PUB_WALK_GROUP, new Set([WALK_PUBS])],
  ]),
} as const;

/** Once per account, when sign-up is finished. Does nothing before or after. */
export function seedDemoFriendsAndSharing(engine: Engine, world: World, account: Account): void {
  if (account.welcomed || !account.profile.username || !account.profile.ageConfirmedAt) return;
  account.welcomed = true;
  const now = new Date(engine.now());
  for (const personId of FIRST_FRIENDS) {
    const asked = stepFriendship(null, 'send', personId, account.id, now);
    const friends = asked.ok && stepFriendship(asked.link, 'accept', account.id, personId, now);
    if (friends && friends.ok && friends.link) account.friendships[personId] = friends.link;
  }
  account.groups = world.welcomeGroups(account);
  const { lists } = engine.options;
  for (const listId of listsWithRachel) {
    if (lists.get(listId)?.visibility === 'private') lists.setVisibility(listId, 'group', RACHEL_GROUP);
  }
  for (const group of account.groups) {
    if (group.members.some((member) => member.userId === account.id)) world.syncGroup(account, group);
  }
  onJoined(account, engine.now());
  engine.touch();
}
