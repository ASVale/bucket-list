/** Groups, and sharing lists with friends and groups. */
import { allItems, CAPS, isListVisibility, overlap, publicDetails, validateGroupName } from '@/core';

import {
  MAX_GROUP_MEMBERS,
  type GroupMember,
  type GroupProgress,
  type GroupsArea,
  type GroupSummary,
  type ListSharing,
  type SharingArea,
} from '../types';
import { onInvited } from './behaviour';
import { invalid, need, notAllowed, notFound, type Engine } from './engine';
import { checkPublic, checkSize } from './publicText';
import { ownValue, type Account, type StoredGroup } from './state';
import { byName, cardOf, type World } from './world';

const isMember = (group: StoredGroup, id: string) => group.members.some((one) => one.userId === id);

export function createGroups(engine: Engine, world: World): GroupsArea {
  async function summary(me: Account, group: StoredGroup): Promise<GroupSummary> {
    const invite = group.invites.find((one) => one.userId === me.id);
    if (!invite) world.syncGroup(me, group);
    const lists = invite ? [] : await Promise.all(
      group.lists.map(async (list) => {
        const collection = await world.resolve(list.listId, list);
        return {
          listId: list.listId,
          title: collection?.title ?? '',
          doneCount: Object.keys(list.ticks).length,
          itemCount: collection?.items.length ?? 0,
        };
      }),
    );
    return {
      id: group.id,
      name: group.name,
      myRole: invite ? 'invited' : group.ownerId === me.id ? 'owner' : 'member',
      memberCount: group.members.length,
      invitedBy: invite ? world.card(me, invite.invitedBy) : null,
      lists,
    };
  }

  function members(me: Account, group: StoredGroup): GroupMember[] {
    const joined = group.members.flatMap(({ userId, joinedAt }): GroupMember[] => {
      const person = world.card(me, userId);
      return person ? [{ person, role: userId === group.ownerId ? 'owner' : 'member', joinedAt }] : [];
    });
    const invited = group.invites.flatMap(({ userId }): GroupMember[] => {
      const person = world.card(me, userId);
      return person ? [{ person, role: 'invited', joinedAt: null }] : [];
    });
    return [...joined, ...invited];
  }

  /** Asked by someone who is now blocked, or no longer in the group: as if it had never been sent. */
  const unwanted = (me: Account, group: StoredGroup) =>
    group.invites.some((one) => one.userId === me.id &&
      (world.relationship(me, one.invitedBy) === 'blocked' || !isMember(group, one.invitedBy)));

  function owned(me: Account, groupId: string): StoredGroup {
    const group = world.group(me, groupId);
    if (group.ownerId !== me.id) throw notAllowed('owner-only');
    return group;
  }

  /** My copies of the group's lists become private again, with their progress. */
  function unlinkLists(groupId: string): void {
    const { lists } = engine.options;
    for (const own of lists.all()) {
      if (own.groupId === groupId) lists.setVisibility(own.collection.id, 'private', null);
    }
  }

  return {
    create: (name) =>
      engine.run(async () => {
        const me = await engine.member();
        const group: StoredGroup = {
          id: engine.id('group'),
          name: need('name', validateGroupName(name, engine.options.filterRules)),
          ownerId: me.id,
          members: [{ userId: me.id, joinedAt: engine.iso() }],
          invites: [],
          lists: [],
        };
        me.groups.push(group);
        engine.touch();
        return summary(me, group);
      }),

    rename: (groupId, name) =>
      engine.run(async () => {
        const me = await engine.member();
        const group = owned(me, groupId);
        group.name = need('name', validateGroupName(name, engine.options.filterRules));
        engine.touch();
        return summary(me, group);
      }),

    invite: (groupId, friendId) =>
      engine.run(async () => {
        const me = await engine.member();
        const group = world.group(me, groupId);
        if (world.relationship(me, friendId) !== 'friend') throw notAllowed('friends-only');
        if (isMember(group, friendId)) throw notAllowed('already-a-member');
        if (group.invites.some((one) => one.userId === friendId)) throw notAllowed('already-invited');
        if (group.members.length + group.invites.length >= MAX_GROUP_MEMBERS) throw notAllowed('group-full');
        engine.limit('groupInvite', me.id);
        group.invites.push({ userId: friendId, invitedBy: me.id, at: engine.iso() });
        onInvited(me, groupId, friendId, engine.now());
        engine.touch();
        return members(me, group);
      }),

    accept: (groupId) =>
      engine.run(async () => {
        const me = await engine.member();
        const group = me.groups.find((one) => one.id === groupId);
        if (!group?.invites.some((one) => one.userId === me.id) || unwanted(me, group)) throw notFound();
        group.invites = group.invites.filter((one) => one.userId !== me.id);
        group.members.push({ userId: me.id, joinedAt: engine.iso() });
        engine.touch();
        return summary(me, group);
      }),

    leave: (groupId) =>
      engine.run(async () => {
        const me = await engine.member();
        const known = me.groups.some(
          (one) => one.id === groupId && (isMember(one, me.id) || one.invites.some((i) => i.userId === me.id)),
        );
        if (!known) throw notFound();
        unlinkLists(groupId);
        // Whoever has been there longest would now own it; from here it is gone.
        me.groups = me.groups.filter((one) => one.id !== groupId);
        engine.touch();
        return null;
      }),

    removeMember: (groupId, userId) =>
      engine.run(async () => {
        const me = await engine.member();
        const group = owned(me, groupId);
        if (userId === me.id) throw notAllowed('yourself');
        const known = isMember(group, userId) || group.invites.some((one) => one.userId === userId);
        if (!known) throw notFound();
        group.members = group.members.filter((one) => one.userId !== userId);
        // Whoever they had asked is asked no longer.
        group.invites = group.invites.filter((one) => one.userId !== userId && one.invitedBy !== userId);
        engine.touch();
        return members(me, group);
      }),

    mine: () =>
      engine.run(async () => {
        const me = await engine.member();
        return Promise.all(me.groups.filter((group) => !unwanted(me, group)).map((group) => summary(me, group)));
      }),

    members: (groupId) =>
      engine.run(async () => {
        const me = await engine.member();
        return members(me, world.group(me, groupId));
      }),
  };
}

export function createSharing(engine: Engine, world: World): SharingArea {
  const { lists } = engine.options;

  function sharingOf(me: Account, listId: string): ListSharing {
    const own = lists.get(listId);
    if (!own) throw notFound();
    // A group from another account on this device, or one I have left.
    const inGroup = me.groups.some((group) => group.id === own.groupId && isMember(group, me.id));
    if (own.visibility === 'group' && !inGroup) return { listId, visibility: 'private', groupId: null };
    return { listId, visibility: own.visibility, groupId: own.groupId };
  }

  async function progress(me: Account, group: StoredGroup, listId: string): Promise<GroupProgress> {
    world.syncGroup(me, group);
    const shared = world.groupList(group, listId);
    const collection = await world.resolve(listId, shared);
    if (!collection) throw notFound();
    const { id, title, kind, formId, wording, items } = collection;
    const who = (userId: string) => (isMember(group, userId) ? world.card(me, userId) : null);
    const ticks = Object.values(shared.ticks);
    return {
      groupId: group.id,
      list: { id, title, kind, formId, wording, items },
      ticks: Object.fromEntries(
        Object.entries(shared.ticks).map(([itemId, tick]) => [itemId, { by: who(tick.by), at: tick.at }]),
      ),
      tally: group.members
        .flatMap(({ userId }) => {
          const person = who(userId);
          return person ? [{ person, count: ticks.filter((tick) => tick.by === userId).length }] : [];
        })
        .sort((a, b) => byName(a.person, b.person)),
    };
  }

  return {
    get: (listId) => engine.run(async () => sharingOf(await engine.anyone(), listId)),

    setVisibility: (listId, visibility, groupId) =>
      engine.run(async () => {
        if (!isListVisibility(visibility)) throw invalid('visibility', 'malformed');
        const me = await (visibility === 'private' ? engine.anyone() : engine.member());
        const before = sharingOf(me, listId);
        if ((visibility === 'group') !== (groupId !== undefined)) throw invalid('groupId', 'group-needed');
        const group = groupId === undefined ? null : world.group(me, groupId);
        const own = lists.get(listId);
        // One that is shared already may be over by now, and must not be stuck where it is.
        if (own && visibility !== 'private' && before.visibility === 'private') checkSize(own);
        if (own && visibility === 'public') {
          checkPublic(own.collection, allItems(own.collection, own.tracker), engine.options.filterRules);
        }
        if (group && !group.lists.some((one) => one.listId === listId)) {
          // Counted for whoever put them there, so that who runs a group makes no difference.
          const mine = me.groups.flatMap((one) => one.lists)
            .filter((one) => one.addedBy === me.id && one.listId !== listId);
          if (mine.length >= CAPS.group_lists_each) throw notAllowed('too-many-lists');
        }

        if (before.groupId && before.groupId !== groupId) {
          // What I brought to the old group leaves with me; what others brought stays.
          const old = me.groups.find((one) => one.id === before.groupId);
          if (old) old.lists = old.lists.filter((one) => one.listId !== listId || one.addedBy !== me.id);
        }
        lists.setVisibility(listId, visibility, groupId ?? null);
        if (group) world.addToGroup(me, group, listId);
        for (const one of me.groups) if (isMember(one, me.id)) world.syncGroup(me, one);
        engine.touch();
        return sharingOf(me, listId);
      }),

    groupProgress: (groupId, listId) =>
      engine.run(async () => {
        const me = await engine.member();
        return progress(me, world.group(me, groupId), listId);
      }),

    setGroupTick: (groupId, listId, itemId, done) =>
      engine.run(async () => {
        const me = await engine.member();
        const group = world.group(me, groupId);
        world.syncGroup(me, group);
        const shared = world.groupList(group, listId);
        const collection = await world.resolve(listId, shared);
        if (!collection?.items.some((item) => item.id === itemId)) throw notFound();
        // An example's tick gives way to a real one, which comes back in step below.
        const own = lists.get(listId);
        const linked = own?.visibility === 'group' && own.groupId === groupId;
        if (done && linked && !ownValue(shared.ticks, itemId)) lists.setDone(listId, itemId, null);
        if (!done) delete shared.ticks[itemId];
        else if (!ownValue(shared.ticks, itemId)) shared.ticks[itemId] = { by: me.id, at: engine.iso() };
        engine.touch();
        return progress(me, group, listId);
      }),

    friendProgress: (friendId, listId) =>
      engine.run(async () => {
        const me = await engine.member();
        const { person, list } = world.visibleList(me, friendId, listId);
        const collection = await world.original(listId);
        if (!collection) throw notFound();
        const entries = world.progress(person.id, list, collection.items);
        const own = lists.get(listId);
        return {
          person: cardOf(person),
          list: { ...(await world.summary(list)), title: collection.title },
          // Where a recipe came from is for friends.
          items: world.relationship(me, friendId) === 'friend' ? collection.items : collection.items.map((item) =>
            item.details ? { ...item, details: publicDetails(item.details) } : item),
          entries,
          overlap: own ? overlap(collection.items, own.mine, { entries }) : null,
        };
      }),

    friendsWithList: (listId) => engine.run(async () => friendsWithList(world, await engine.anyone(), listId)),

    friendsWhoHaveDone: (listId, itemId) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const friends = world.friendsOf(me).flatMap((person) => {
          const list = world.visibleLists(me, person).find((one) => one.listId === listId);
          return list ? [{ person, list }] : [];
        });
        const collection = friends.length > 0 ? await world.original(listId) : null;
        if (!collection) return [];
        return friends
          .flatMap(({ person, list }) => {
            const entry = ownValue(world.progress(person.id, list, collection.items), itemId);
            if (!entry) return [];
            const { doneAt, sentiment } = entry;
            return [{ person: cardOf(person), doneAt, ...(sentiment ? { sentiment } : {}) }];
          })
          .sort((a, b) => (a.doneAt < b.doneAt ? 1 : -1));
      }),
  };
}

export function friendsWithList(world: World, me: Account, listId: string) {
  return world
    .friendsOf(me)
    .flatMap((person) => {
      const list = world.visibleLists(me, person).find((one) => one.listId === listId);
      return list
        ? [{ person: cardOf(person), doneCount: world.doneCount(list), itemCount: list.itemCount }]
        : [];
    })
    .sort((a, b) => byName(a.person, b.person));
}
