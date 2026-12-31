/** Putting lists in groups and taking them out, and which of my own they are linked to. */
import { allItems, CAPS, inCommon, validateListTitle, type Collection, type CollectionId } from '@/core';

import type { GroupListsArea, PutInGroup } from '../types';
import { invalid, need, notAllowed, notFound, type Engine } from './engine';
import type { OwnList } from './lists';
import { checkSize, isForm, isKind, publicWording } from './publicText';
import type { Account, StoredGroup, StoredGroupList } from './state';
import type { World } from './world';

/** Whoever put it there may take it out, and whoever runs the group. */
export const canTakeOut = (me: Account, group: StoredGroup, list: StoredGroupList): boolean =>
  list.addedBy === me.id || group.ownerId === me.id;

export function createGroupLists(engine: Engine, world: World) {
  const { lists } = engine.options;

  function open(me: Account, groupId: string): StoredGroup {
    const group = world.group(me, groupId);
    world.syncGroup(me, group);
    return group;
  }

  /** One of my own, and not a group's. */
  function mine(listId: CollectionId): OwnList {
    const own = lists.get(listId);
    if (!own) throw notFound();
    if (own.visibility === 'group') throw notAllowed('group-list');
    return own;
  }

  const common = (one: OwnList, other: OwnList) =>
    inCommon([one.collection, one.tracker], [other.collection, other.tracker]);

  /** Give the group a list of its own, with nothing ticked. A group has only one made from any list: that one is kept. */
  function put(me: Account, group: StoredGroup, source: Collection, originId?: CollectionId): PutInGroup {
    const known = group.lists.find((one) => originId !== undefined && one.originId === originId);
    if (known) return { listId: known.listId, added: false, personalId: world.linkedTo(known.listId)?.collection.id ?? null };
    // Counted for whoever put them there, so that who runs a group makes no difference.
    const put = me.groups.flatMap((one) => one.lists).filter((one) => one.addedBy === me.id);
    if (put.length >= CAPS.group_lists_each) throw notAllowed('too-many-lists');
    checkSize({ collection: source, tracker: { customItems: [], entries: {} } });
    const title = need('title', validateListTitle(source.title, engine.options.filterRules));
    engine.limit('createList', me.id);

    const { sharedWith: _mine, ...collection } = source;
    const listId = engine.id('shared');
    const snapshot = { ...collection, id: listId, title };
    group.lists.push({ listId, originId: originId ?? listId, addedBy: me.id, snapshot, ticks: {}, inStep: [] });
    engine.touch();
    // It is on the device, and linked, from here on.
    world.syncGroup(me, group);
    return { listId, added: true, personalId: world.linkedTo(listId)?.collection.id ?? null };
  }

  function add(me: Account, groupId: string, listId: CollectionId): PutInGroup {
    const group = open(me, groupId);
    if (group.lists.some((one) => one.listId === listId)) return { listId, added: false, personalId: world.linkedTo(listId)?.collection.id ?? null };
    const own = mine(listId);
    const done = put(me, group, { ...own.collection, items: allItems(own.collection, own.tracker) }, own.originId);
    // Asked for by hand, so linked even if the two were being kept apart.
    if (done.personalId === null) lists.link(done.listId, listId);
    return { ...done, personalId: done.personalId ?? listId };
  }

  const area: GroupListsArea = {
    add: (groupId, listId) => engine.run(async () => add(await engine.member(), groupId, listId)),

    addReadyMade: (groupId, id, formId) =>
      engine.run(async () => {
        if (formId !== undefined && !isForm(formId)) throw invalid('formId', 'malformed');
        const me = await engine.member();
        const group = open(me, groupId);
        // One that I published is one of mine.
        const published = me.published.find((one) => one.id === id);
        if (published && lists.get(published.listId)) return add(me, groupId, published.listId);
        const title = world.communityTitle(me, id);
        const original = published?.collection ?? (await world.original(id));
        if (!original) throw notFound();
        return put(me, group, { ...original, title, formId: formId ?? original.formId }, id);
      }),

    create: (groupId, { title, kind, formId, ranked, wording }) =>
      engine.run(async () => {
        if (!isForm(formId)) throw invalid('formId', 'malformed');
        if (!isKind(kind)) throw invalid('items', 'malformed');
        const me = await engine.member();
        const group = open(me, groupId);
        const words = publicWording(wording, engine.options.filterRules);
        return put(me, group, { id: '', title, kind, formId, ranked, wording: words, items: [] });
      }),

    takeOut: (groupId, listId) =>
      engine.run(async () => {
        const me = await engine.member();
        const group = open(me, groupId);
        const list = world.groupList(group, listId);
        if (!canTakeOut(me, group, list)) throw notAllowed('not-yours-to-take-out');
        group.lists = group.lists.filter((one) => one !== list);
        const isOn = (target: Account['comments'][number]['target']) =>
          target.on === 'item' && 'groupId' in target && target.groupId === groupId && target.listId === listId;
        me.comments = me.comments.filter((one) => !isOn(one.target));
        me.planned = me.planned.filter((event) => event.does !== 'reply' || !isOn(event.target));
        engine.touch();
        return { keptAs: lists.get(listId) ? lists.letGo(listId, false) : null };
      }),

    keepCopy: (groupId, listId) =>
      engine.run(async () => {
        const me = await engine.member();
        const list = world.groupList(open(me, groupId), listId);
        const linked = world.linkedTo(listId);
        if (linked) return { listId: linked.collection.id, added: false };
        if (!world.hasRoomForList(me)) throw notAllowed('too-many-lists');
        engine.limit('createList', me.id);
        const originId = list.originId ?? listId;
        const original = originId === listId ? null : await world.original(originId);
        const kept = lists.keepCopy(listId, original ?? undefined);
        if (kept === null) throw notAllowed('too-many-lists');
        if (kept === originId && world.entry(originId)) me.saved[originId] ??= engine.iso();
        engine.touch();
        return { listId: kept, added: true };
      }),

    link: (groupId, listId, personalId) =>
      engine.run(async () => {
        const me = await engine.member();
        world.groupList(open(me, groupId), listId);
        const group = lists.get(listId);
        if (!group) throw notFound();
        if (personalId !== null && common(group, mine(personalId)) === 0) throw notAllowed('nothing-in-common');
        lists.link(listId, personalId);
        return { personalId };
      }),

    linkable: (groupId, listId) =>
      engine.run(async () => {
        const me = await engine.member();
        world.groupList(open(me, groupId), listId);
        const group = lists.get(listId);
        if (!group) throw notFound();
        return lists.all()
          .filter((own) => own.visibility !== 'group')
          .map((own) => ({ listId: own.collection.id, title: own.collection.title, inCommon: common(group, own) }))
          .filter((one) => one.inCommon > 0)
          .sort((a, b) => b.inCommon - a.inCommon || a.title.localeCompare(b.title));
      }),
  };
  return { area, add };
}
