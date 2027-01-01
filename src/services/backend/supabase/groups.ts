/** Groups, the lists that belong to them, and who can see a list of one's own. */
import {
  allItems, canTellGroups, inCommon, isListVisibility, isOpenToOthers, overlap, validateGroupName, validateListTitle,
  type CollectionId, type FormId, type ListKind, type Sentiment, type Wording,
} from '@/core';

import type { OwnList } from '../local/lists';
import { checkPublic, checkSize, isForm, isKind, publicWording } from '../local/publicText';
import { invalid, need, notAllowed, notFound, Refusal } from '../local/refusal';
import {
  MAX_GROUP_MEMBERS,
  type GroupListsArea, type GroupMember, type GroupProgress, type GroupsArea, type GroupSummary, type GroupWords,
  type ListSharing, type PersonCard, type PutInGroup, type SharingArea,
} from '../types';
import { offline, run, within } from './ask';
import { isUuid, type Here } from './here';
import { byName, card, iso, itemOf, sharedList, type RawCard, type RawEntry, type RawItem, type RawSharedList } from './shapes';

/** How long a list that is being looked at waits for this device's own changes to be sent. */
const PATIENCE_MS = 4000;

interface RawGroup {
  id: string;
  name: string;
  myRole: GroupSummary['myRole'];
  members: number;
  invitedBy: RawCard | null;
  lists: {
    tracker: string;
    title: string;
    things: number;
    done: number;
    personal: string | null;
    addedBy: RawCard | null;
    canTakeOut: boolean;
    lastTick: { itemId: string; title: string; at: string; by: RawCard | null } | null;
    lastComment: { id: string; itemId: string; title: string; body: string; createdAt: string; author: RawCard } | null;
  }[];
}
interface RawMember {
  person: RawCard;
  role: GroupMember['role'];
  joinedAt: string | null;
}

/** The groups I am in or asked into, or the one that is named. */
async function groupsInFull(here: Here, groupId: string | null = null): Promise<RawGroup[]> {
  await here.member();
  return here.ask.call<RawGroup[]>('groups_in_full', { p_group: groupId });
}

/** One that I am in. Being asked into it is not enough. */
async function groupOf(here: Here, groupId: string): Promise<RawGroup> {
  const [group] = await groupsInFull(here, groupId);
  if (!group || group.myRole === 'invited') throw notFound();
  return group;
}

export function createGroups(here: Here): GroupsArea {
  const { ask } = here;

  const summary = ({ id, name, myRole, members, invitedBy, lists }: RawGroup): GroupSummary => ({
    id, name, myRole,
    memberCount: members,
    invitedBy: invitedBy && card(invitedBy),
    lists: lists.map(({ tracker, title, things, done, personal, addedBy, canTakeOut, lastTick, lastComment }) => ({
      listId: here.idFor(tracker), title, doneCount: done, itemCount: things,
      personalId: personal && here.idFor(personal),
      addedBy: addedBy && card(addedBy),
      canTakeOut,
      lastTick: lastTick && { ...lastTick, at: iso(lastTick.at), by: lastTick.by && card(lastTick.by) },
      lastComment: lastComment && { ...lastComment, createdAt: iso(lastComment.createdAt), author: card(lastComment.author) },
    })),
  });

  async function people(groupId: string): Promise<GroupMember[]> {
    const rows = await ask.call<RawMember[]>('group_people', { p_group: groupId });
    return rows.map(({ person, role, joinedAt }) => ({ person: card(person), role, joinedAt: joinedAt && iso(joinedAt) }));
  }

  const summaryOf = async (groupId: string) => summary(await groupOf(here, groupId));

  async function owned(groupId: string): Promise<void> {
    if ((await groupOf(here, groupId)).myRole !== 'owner') throw notAllowed('owner-only');
  }

  const dropInvite = (groupId: string, userId: string) =>
    ask.rows((from) => from('group_invites').delete().eq('group_id', groupId).eq('invitee_id', userId).select('invitee_id'));

  return {
    create: (name) =>
      run(async () => {
        await here.member();
        const p_name = need('name', validateGroupName(name, here.needs.filterRules));
        return summaryOf(await ask.call<string>('create_group', { p_name }, 'name'));
      }),

    rename: (groupId, input) =>
      run(async () => {
        await owned(groupId);
        const name = need('name', validateGroupName(input, here.needs.filterRules));
        await ask.rows((from) => from('groups').update({ name }).eq('id', groupId).select('id'), 'name');
        return summaryOf(groupId);
      }),

    invite: (groupId, friendId) =>
      run(async () => {
        await here.member();
        const already = await people(groupId);
        const there = already.find((one) => one.person.id === friendId);
        if (there) throw notAllowed(there.role === 'invited' ? 'already-invited' : 'already-a-member');
        if (already.length >= MAX_GROUP_MEMBERS) throw notAllowed('group-full');
        await ask.call('invite_to_group', { p_group: groupId, p_user: friendId });
        return people(groupId);
      }),

    accept: (groupId) =>
      run(async () => {
        await here.member();
        await here.whole(() => ask.call('accept_group_invite', { p_group: groupId }));
        return summaryOf(groupId);
      }),

    leave: (groupId) =>
      run(async () => {
        const me = await here.member();
        const [group] = await groupsInFull(here, groupId);
        if (!group) throw notFound();
        // The database makes the copies that are kept as I go, in the same transaction.
        if (group.myRole !== 'invited') await here.whole(() => ask.call('leave_group', { p_group: groupId }));
        else if ((await dropInvite(groupId, me.id)).length === 0) throw notFound();
        return null;
      }),

    removeMember: (groupId, userId) =>
      run(async () => {
        await owned(groupId);
        if (userId === (await here.member()).id) throw notAllowed('yourself');
        const there = (await people(groupId)).find((one) => one.person.id === userId);
        if (!there) throw notFound();
        if (there.role === 'invited') await dropInvite(groupId, userId);
        else await here.whole(() => ask.call('remove_group_member', { p_group: groupId, p_user: userId }));
        return people(groupId);
      }),

    mine: () => run(async () => (await groupsInFull(here)).map(summary)),
    members: (groupId) =>
      run(async () => {
        await here.member();
        return people(groupId);
      }),
  };
}

// --- A group's lists ------------------------------------------------------------------------

export function createGroupLists(here: Here): GroupListsArea {
  const { ask, lists } = here;

  /** What came of putting a list in: the group's, and mine that it is linked to. */
  async function put(groupId: string, change: (before: RawGroup) => Promise<{ tracker: string; added?: boolean }>): Promise<PutInGroup> {
    const before = await groupOf(here, groupId);
    const { tracker, added } = await here.whole(() => change(before));
    const now = (await groupOf(here, groupId)).lists.find((one) => one.tracker === tracker);
    return {
      listId: here.idFor(tracker),
      added: added ?? !before.lists.some((one) => one.tracker === tracker),
      personalId: now?.personal ? here.idFor(now.personal) : null,
    };
  }

  const add: GroupListsArea['add'] = (groupId, listId) =>
    run(async () => {
      const own = lists.get(listId);
      if (own?.visibility === 'group' && own.groupId === groupId) return { listId, added: false, personalId: own.personalId ?? null };
      await here.member();
      const { collection, tracker } = here.own(listId);
      // Notes and visits stay behind, so they do not count.
      checkSize({ collection: { items: allItems(collection, tracker) }, tracker: { customItems: [], entries: {} } });
      need('title', validateListTitle(collection.title, here.needs.filterRules));
      return put(groupId, async () => ({
        tracker: await ask.call<string>('share_list_with_group', { p_tracker: await here.tracker(listId), p_group: groupId }),
      }));
    });

  /** One of the group's, as the database has it. */
  async function groupList(groupId: string, listId: CollectionId) {
    const tracker = here.trackerOf(listId);
    const list = (await groupOf(here, groupId)).lists.find((one) => one.tracker === tracker);
    if (!list) throw notFound();
    return list;
  }

  /** The same on this device, fetched if it has not come yet. */
  async function onDevice(tracker: string): Promise<OwnList> {
    const onIt = () => lists.get(here.idFor(tracker));
    const known = onIt();
    if (known) return known;
    const came = await here.inStep();
    const list = onIt();
    if (!list) throw came ? notFound() : offline();
    return list;
  }

  const common = (one: OwnList, other: OwnList) => inCommon([one.collection, one.tracker], [other.collection, other.tracker]);

  return {
    add,

    addReadyMade: (groupId, id, formId) =>
      run(async () => {
        if (formId !== undefined && !isForm(formId)) throw invalid('formId', 'malformed');
        await here.member();
        if (isUuid(id)) {
          return put(groupId, async () => ({
            tracker: await ask.call<string>('add_ready_made_to_group', { p_collection: id, p_group: groupId, p_form_id: formId ?? null }),
          }));
        }
        const { collection } = await here.readyMade(id);
        return put(groupId, () => ask.call('put_ready_made_in_group', {
          p_group: groupId, p_ready_made: id, p_title: collection.title, p_kind: collection.kind,
          p_form_id: formId ?? collection.formId, p_ranked: collection.ranked ?? false,
          p_wording: collection.wording, p_items: collection.items,
        }));
      }),

    create: (groupId, { title, kind, formId, ranked, wording }) =>
      run(async () => {
        if (!isForm(formId)) throw invalid('formId', 'malformed');
        if (!isKind(kind)) throw invalid('items', 'malformed');
        await here.member();
        const p_title = need('title', validateListTitle(title, here.needs.filterRules));
        const p_wording = publicWording(wording, here.needs.filterRules);
        return put(groupId, async () => ({
          tracker: await ask.call<string>('create_list', {
            p_title, p_kind: kind, p_form_id: formId, p_ranked: ranked ?? false, p_wording, p_items: [], p_group: groupId,
          }, 'title'),
        }));
      }),

    takeOut: (groupId, listId) =>
      run(async () => {
        const { tracker, canTakeOut, personal } = await groupList(groupId, listId);
        if (!canTakeOut) throw notAllowed('not-yours-to-take-out');
        const had = new Set(lists.all().map((own) => own.collection.id));
        const origin = lists.get(listId)?.originId;
        const gone = await here.whole(() => ask.rows((from) => from('trackers').delete().eq('id', tracker).select('id')));
        if (gone.length === 0) throw notAllowed('not-yours-to-take-out');
        if (personal) return { keptAs: here.idFor(personal) };
        // The database made me a copy if there was something of mine on it, and it has just come.
        const kept = lists.all().find((own) => own.visibility !== 'group' && !had.has(own.collection.id)
          && (origin === undefined || own.originId === origin || own.originId === own.collection.id));
        return { keptAs: kept?.collection.id ?? null };
      }),

    keepCopy: (groupId, listId) =>
      run(async () => {
        const { tracker, personal } = await groupList(groupId, listId);
        if (personal) return { listId: (await onDevice(personal)).collection.id, added: false };
        here.checkRoom();
        const kept = await here.whole(() => ask.call<string>('keep_personal_copy', { p_tracker: tracker }));
        return { listId: (await onDevice(kept)).collection.id, added: true };
      }),

    link: (groupId, listId, personalId) =>
      run(async () => {
        const { tracker } = await groupList(groupId, listId);
        if (personalId !== null) here.own(personalId);
        await here.whole(async () => ask.call('link_group_list', {
          p_tracker: tracker, p_personal: personalId === null ? null : await here.tracker(personalId),
        }));
        return { personalId };
      }),

    linkable: (groupId, listId) =>
      run(async () => {
        const group = await onDevice((await groupList(groupId, listId)).tracker);
        return lists.all()
          .filter((own) => own.visibility !== 'group')
          .map((own) => ({ listId: own.collection.id, title: own.collection.title, inCommon: common(group, own) }))
          .filter((one) => one.inCommon > 0)
          .sort((a, b) => b.inCommon - a.inCommon || a.title.localeCompare(b.title));
      }),
  };
}

// --- Sharing ------------------------------------------------------------------------------

interface RawGroupList {
  group: string;
  title: string;
  kind: ListKind;
  formId: FormId;
  wording: Wording;
  personal: string | null;
  items: RawItem[];
  people: RawCard[];
  ticks: { itemId: string; at: string; by: string | null }[];
  doneThemselves: { itemId: string; by: string; at: string }[];
  words: { itemId: string; by: string; note?: string; sentiment?: Sentiment; score?: number }[];
}

export function createSharing(here: Here, addToGroup: GroupListsArea['add']): SharingArea {
  const { ask, lists } = here;
  /** Who was in some groups when last asked, for when there is no connection. */
  let lastSeen: { of: string; readers: PersonCard[] } | null = null;

  async function readersIn(groupIds: string[]): Promise<PersonCard[]> {
    if (groupIds.length === 0) return [];
    const me = await here.member();
    const of = [me.id, ...groupIds].join();
    try {
      const readers = (await ask.call<RawCard[]>('people_in', { p_groups: groupIds })).map(card).sort(byName);
      lastSeen = { of, readers };
      return readers;
    } catch (error) {
      if (lastSeen?.of === of) return lastSeen.readers;
      throw error;
    }
  }

  async function sharingOf(listId: CollectionId): Promise<ListSharing> {
    const own = lists.get(listId);
    if (!own) throw notFound();
    const { visibility, groupId } = own;
    if (visibility === 'group') {
      if (!groupId) return { listId, visibility: 'private', groupId: null, inGroups: [], readers: [] };
      return { listId, visibility, groupId, inGroups: [], readers: await readersIn([groupId]) };
    }
    const inGroups = lists.all().flatMap((one) =>
      one.visibility === 'group' && one.groupId && one.personalId === listId ? [{ groupId: one.groupId, listId: one.collection.id }] : []);
    // A Private list tells its groups nothing, so nobody reads what is written on it.
    const readIn = canTellGroups(visibility) ? [...new Set(inGroups.map((one) => one.groupId))].sort() : [];
    return { listId, visibility, groupId: null, inGroups, readers: await readersIn(readIn) };
  }

  async function progress(groupId: string, listId: CollectionId): Promise<GroupProgress> {
    // What was ticked here goes first, if it can: the answer is right for the others either way.
    await within(PATIENCE_MS, here.sync.syncNow());
    const tracker = here.trackerOf(listId);
    if (!tracker) throw notFound();
    const raw = await ask.call<RawGroupList>('group_list_in_full', { p_tracker: tracker });
    if (raw.group !== groupId) throw notFound();
    const people = raw.people.map(card).sort(byName);
    const known = new Map(people.map((person) => [person.id, person]));
    const items = raw.items.map(itemOf);
    // In the order of the names, as `people` is.
    const each = <R extends { itemId: string; by: string }, T>(rows: readonly R[], say: (row: R, person: PersonCard) => T) => {
      const found: Record<string, T[]> = {};
      for (const person of people) for (const row of rows) if (row.by === person.id) (found[row.itemId] ??= []).push(say(row, person));
      return found;
    };
    return {
      groupId,
      list: { id: here.idFor(tracker), title: raw.title, kind: raw.kind, formId: raw.formId, wording: raw.wording, items },
      ticks: Object.fromEntries(raw.ticks.map(({ itemId, by, at }) => [itemId, { by: (by && known.get(by)) || null, at: iso(at) }])),
      tally: people.map((person) => ({ person, count: raw.ticks.filter((tick) => tick.by === person.id).length })),
      doneThemselves: each(raw.doneThemselves, ({ at }, person) => ({ person, at: iso(at) })),
      words: each(raw.words, ({ note, sentiment, score }, person): GroupWords =>
        ({ person, ...(note && { note }), ...(sentiment && { sentiment }), ...(score !== undefined && { score }) })),
      personalId: raw.personal && here.idFor(raw.personal),
    };
  }

  return {
    get: (listId) =>
      run(async () => {
        await here.account();
        return sharingOf(listId);
      }),

    setVisibility: (listId, visibility, groupId) =>
      run(async () => {
        if (!isListVisibility(visibility)) throw invalid('visibility', 'malformed');
        if ((visibility === 'group') !== (groupId !== undefined)) throw invalid('groupId', 'group-needed');
        await here.member();
        if (groupId !== undefined) {
          const put = await addToGroup(groupId, listId);
          if (!put.ok) throw new Refusal(put.error);
          return sharingOf(listId);
        }
        const own = here.own(listId);
        // One that is shared already may be over by now, and must not be stuck where it is.
        if (isOpenToOthers(visibility) && !isOpenToOthers(own.visibility)) checkSize(own);
        if (visibility === 'public') checkPublic(own.collection, allItems(own.collection, own.tracker), here.needs.filterRules);
        // The database first: until it has said yes, others see the list as they did, and so must the page.
        await here.whole(async () => {
          const tracker = await here.tracker(listId);
          const changed = await ask.rows((from) => from('trackers').update({ visibility }).eq('id', tracker).select('id'), 'visibility');
          if (changed.length === 0) throw notFound();
          lists.setVisibility(listId, visibility, null);
        });
        return sharingOf(listId);
      }),

    groupProgress: (groupId, listId) =>
      run(async () => {
        await here.member();
        return progress(groupId, listId);
      }),

    setGroupTick: (groupId, listId, itemId, done) =>
      run(async () => {
        await here.member();
        const list = lists.get(listId);
        if (!list || list.groupId !== groupId) throw notFound();
        if (!allItems(list.collection, list.tracker).some((item) => item.id === itemId)) throw notFound();
        const isDone = list.tracker.entries[itemId]?.status === 'done';
        const alsoTicked = done === isDone ? null : lists.setDone(listId, itemId, done ? new Date(here.needs.now()).toISOString() : null);
        return { ...(await progress(groupId, listId)), alsoTicked };
      }),

    friendProgress: (friendId, listId) =>
      run(async () => {
        await here.member();
        const raw = await ask.call<{ person: RawCard; list: RawSharedList; items: RawItem[]; entries: Record<string, RawEntry> }>(
          'their_list', { p_user: friendId, p_list: here.trackerOf(listId) ?? listId });
        const items = raw.items.map(itemOf);
        const entries = Object.fromEntries(Object.entries(raw.entries).map(([id, { doneAt, ...entry }]) =>
          [id, { ...entry, ...(doneAt && { doneAt: iso(doneAt) }) }]));
        // By the database, or on this device if it has not got there yet.
        const own = (raw.list.mine ? lists.get(here.idFor(raw.list.mine)) : null) ?? here.personalCopy(raw.list.readyMade ?? listId);
        return {
          person: card(raw.person),
          list: { ...sharedList(raw.list, here.idOf(raw.list)), inCommon: own !== null },
          items, entries,
          overlap: own ? overlap(items, own.mine, { entries }) : null,
        };
      }),

    friendsWithList: (listId) => run(() => friendsWith(here, listId)),

    friendsWhoHaveDone: (listId, itemId) =>
      run(async () => {
        await here.member();
        const rows = await ask.call<{ person: RawCard; doneAt?: string; sentiment?: Sentiment }[]>(
          'friends_with_list', { p_list: here.trackerOf(listId) ?? listId, p_item: itemId });
        return rows.map(({ person, doneAt, ...rest }) => ({ person: card(person), ...(doneAt && { doneAt: iso(doneAt) }), ...rest }));
      }),
  };
}

export async function friendsWith(here: Here, listId: string) {
  await here.member();
  const rows = await here.ask.call<{ person: RawCard; done: number; things: number }[]>(
    'friends_with_list', { p_list: here.trackerOf(listId) ?? listId });
  return rows
    .map(({ person, done, things }) => ({ person: card(person), doneCount: done, itemCount: things }))
    .sort((a, b) => byName(a.person, b.person));
}
