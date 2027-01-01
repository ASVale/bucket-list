/** Groups, and sharing lists with friends and groups. */
import { allItems, canTellGroups, isListVisibility, isOpenToOthers, overlap, publicDetails, validateGroupName } from '@/core';

import {
  MAX_GROUP_MEMBERS,
  type GroupMember,
  type GroupProgress,
  type GroupsArea,
  type GroupSummary,
  type GroupTicked,
  type ListSharing,
  type SharingArea,
} from '../types';
import { onInvited } from './behaviour';
import { invalid, need, notAllowed, notFound, type Engine } from './engine';
import { canTakeOut, type createGroupLists } from './groupLists';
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
          personalId: world.linkedTo(list.listId)?.collection.id ?? null,
          addedBy: isMember(group, list.addedBy) ? world.card(me, list.addedBy) : null,
          canTakeOut: canTakeOut(me, group, list),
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
        const group = me.groups.find((one) => one.id === groupId);
        if (!group || (!isMember(group, me.id) && !group.invites.some((one) => one.userId === me.id))) throw notFound();
        // What the group has done by now is on my own lists before its lists go.
        if (isMember(group, me.id)) world.syncGroup(me, group);
        const { lists } = engine.options;
        for (const own of lists.all()) if (own.groupId === groupId) lists.letGo(own.collection.id, true);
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

export function createSharing(engine: Engine, world: World, addToGroup: ReturnType<typeof createGroupLists>['add']): SharingArea {
  const { lists } = engine.options;

  function sharingOf(me: Account, listId: string): ListSharing {
    const own = lists.get(listId);
    if (!own) throw notFound();
    // A group from another account on this device, or one I have left.
    const inGroup = me.groups.some((group) => group.id === own.groupId && isMember(group, me.id));
    if (own.visibility === 'group' && !inGroup) return { listId, visibility: 'private', groupId: null, inGroups: [], readers: [] };
    const inGroups = me.groups.flatMap((group) => group.lists.flatMap((list) =>
      isMember(group, me.id) && world.linkedTo(list.listId)?.collection.id === listId ? [{ groupId: group.id, listId: list.listId }] : []));
    // A Private list tells its groups nothing, so nobody reads what is written on it.
    const readIn = own.visibility === 'group' ? [own.groupId] : canTellGroups(own.visibility) ? inGroups.map(({ groupId }) => groupId) : [];
    const others = me.groups.filter(({ id }) => readIn.includes(id)).flatMap(({ members }) => members.map(({ userId }) => userId));
    const readers = [...new Set(others)].filter((id) => id !== me.id).flatMap((id) => world.card(me, id) ?? []).sort(byName);
    return { listId, visibility: own.visibility, groupId: own.groupId, inGroups, readers };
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
      doneThemselves: await world.doneThemselves(me, group, shared, items),
      words: await world.words(me, group, shared, items),
      personalId: world.linkedTo(listId)?.collection.id ?? null,
    };
  }

  return {
    get: (listId) => engine.run(async () => sharingOf(await engine.anyone(), listId)),

    setVisibility: (listId, visibility, groupId) =>
      engine.run(async () => {
        if (!isListVisibility(visibility)) throw invalid('visibility', 'malformed');
        // Neither of the first two shows it to anybody who could open it.
        const me = await (isOpenToOthers(visibility) ? engine.member() : engine.anyone());
        const before = sharingOf(me, listId);
        if ((visibility === 'group') !== (groupId !== undefined)) throw invalid('groupId', 'group-needed');
        if (groupId !== undefined) {
          addToGroup(me, groupId, listId);
          return sharingOf(me, listId);
        }
        if (before.visibility === 'group') throw notAllowed('group-list');
        const own = lists.get(listId);
        // One that is shared already may be over by now, and must not be stuck where it is.
        if (own && isOpenToOthers(visibility) && !isOpenToOthers(before.visibility)) checkSize(own);
        if (own && visibility === 'public') {
          checkPublic(own.collection, allItems(own.collection, own.tracker), engine.options.filterRules);
        }
        lists.setVisibility(listId, visibility, null);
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
        let alsoTicked: GroupTicked['alsoTicked'] = null;
        if (done !== (ownValue(shared.ticks, itemId) !== undefined)) {
          // An example's tick gives way to a real one. The group hears of it when the two are brought into step.
          if (done) lists.setDone(listId, itemId, null);
          alsoTicked = lists.setDone(listId, itemId, done ? engine.iso() : null);
        }
        return { ...(await progress(me, group, listId)), alsoTicked };
      }),

    friendProgress: (friendId, listId) =>
      engine.run(async () => {
        const me = await engine.member();
        const theirs = world.originOf(listId);
        const { person, list } = world.visibleList(me, friendId, theirs);
        const collection = await world.original(theirs);
        if (!collection) throw notFound();
        const entries = world.progress(person.id, list, collection.items);
        const own = world.copyOf(theirs);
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

    friendsWithList: (listId) => engine.run(async () => friendsWithList(world, await engine.anyone(), world.originOf(listId))),

    friendsWhoHaveDone: (listId, itemId) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const theirs = world.originOf(listId);
        const friends = world.friendsOf(me).flatMap((person) => {
          const list = world.visibleLists(me, person).find((one) => one.listId === theirs);
          return list ? [{ person, list }] : [];
        });
        const collection = friends.length > 0 ? await world.original(theirs) : null;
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
