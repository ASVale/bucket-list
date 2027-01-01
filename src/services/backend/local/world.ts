/**
 * Questions about people and lists that several areas ask, all answered from
 * one account's point of view. Visibility always comes from `@/core`.
 */
import {
  allItems,
  CAPS,
  canSeeCard,
  canSeeTracker,
  canTellGroups,
  countsForMember,
  doneThemselves,
  looksBack,
  reconcileShared,
  wordsForGroup,
  type Collection,
  type CollectionId,
  type Item,
  type ItemId,
  type ListVisibility,
  type Relationship,
  type Sentiment,
  type SharedTick,
  type Viewer,
  type Words,
} from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import type { CommentTarget, GroupWords, PersonCard, ProfileBadge, SharedListSummary, Standing } from '../types';
import type { CommunityIndexEntry } from './community';
import { demoWords, feelingAbout } from './demoWords';
import { notFound, type Engine } from './engine';
import { fraction } from './hash';
import type { OwnList } from './lists';
import { BEEN_TO, demoFriendsOf, demoPerson, JOSS, PEOPLE, PRIYA, RACHEL, type DemoPerson } from './people';
import { ownValue, type Account, type StoredGroup, type StoredGroupList } from './state';

const DAY = 86_400_000;

/** Rachel and the user: every starter list that says it is shared with her. */
export const RACHEL_GROUP = 'group-rachel';
export const PUB_WALK_GROUP = 'group-pub-walk';
/** A group the user is not in: it must behave as if it did not exist. */
export const OTHER_GROUP = 'group-cold-water';

export interface PersonList {
  listId: CollectionId;
  title: string;
  done: number;
  itemCount: number;
  visibility: ListVisibility;
}

export interface DoneEntry {
  status: 'done';
  doneAt: string;
  sentiment?: Sentiment;
}

const samples = new Map(sampleCollections.map((collection) => [collection.id, collection]));
export const listsWithRachel = sampleCollections
  .filter((collection) => collection.sharedWith === 'Rachel')
  .map((collection) => collection.id);
/** Made from a list that the user has one of their own of: the two are linked. */
export const RACHEL_PUBS = 'group-rachel-pubs';
export const WALK_PUBS = 'group-pub-walk-pubs';
const PUBS_TOGETHER = 4;

export class World {
  constructor(private readonly engine: Engine) {}

  // --- People --------------------------------------------------------------------

  myCard(me: Account): PersonCard {
    const { id, username, displayName, avatarId, titleId } = me.profile;
    return { id, username: username ?? '', displayName: displayName || username || '', avatarId, titleId };
  }

  relationship(me: Account, otherId: string): Relationship {
    if (otherId === me.id) return 'self';
    const status = ownValue(me.friendships, otherId)?.status;
    return status === 'accepted' ? 'friend' : status === 'blocked' ? 'blocked' : 'stranger';
  }

  standing(me: Account, otherId: string): Standing {
    if (otherId === me.id) return 'you';
    const link = ownValue(me.friendships, otherId);
    if (!link) return 'none';
    if (link.status === 'accepted') return 'friend';
    if (link.status === 'pending') {
      return link.requesterId === me.id ? 'request-sent' : 'request-received';
    }
    return link.blockedBy?.includes(me.id) ? 'blocked-by-you' : 'none';
  }

  /** The card of anyone still around and visible to me, or null. */
  card(me: Account, id: string): PersonCard | null {
    if (id === me.id) return this.myCard(me);
    const person = demoPerson(id);
    if (!person || !canSeeCard({ relationship: this.relationship(me, id) })) return null;
    return cardOf(person);
  }

  friendsOf(me: Account): DemoPerson[] {
    return PEOPLE.filter((person) => this.relationship(me, person.id) === 'friend');
  }

  /** People who are friends with both me and `id`. */
  mutualFriends(me: Account, id: string): DemoPerson[] {
    const theirs = new Set(demoFriendsOf(id));
    return this.friendsOf(me).filter((person) => theirs.has(person.id));
  }

  // --- Lists -----------------------------------------------------------------------

  entry(listId: CollectionId): CommunityIndexEntry | undefined {
    return this.engine.options.community.find((entry) => entry.id === listId);
  }

  /** A published list I may see: not one I reported, nor by someone blocked. */
  seesEntry(me: Account, entry: CommunityIndexEntry): boolean {
    if (me.hidden.includes(entry.id)) return false;
    return entry.authorId === undefined || this.card(me, entry.authorId) !== null;
  }

  /** The title of a community list I may see. Any other does not exist. */
  communityTitle(me: Account, id: string): string {
    const mine = me.published.find((list) => list.id === id);
    if (mine) return mine.collection.title;
    const entry = this.entry(id);
    if (!entry || !this.seesEntry(me, entry)) throw notFound();
    return entry.title;
  }

  /** A list's items, wherever they come from. My own copy is preferred. */
  async resolve(listId: CollectionId, group?: StoredGroupList): Promise<Collection | null> {
    const own = this.engine.options.lists.get(listId);
    if (own) return { ...own.collection, items: allItems(own.collection, own.tracker) };
    return group?.snapshot ?? (await this.original(group?.originId ?? listId));
  }

  /** A list as published, without anything I have added to my copy. */
  async original(listId: CollectionId): Promise<Collection | null> {
    const sample = samples.get(listId);
    if (sample) return sample;
    const entry = this.entry(listId);
    if (!entry) return null;
    // Only what a list is made of: generated files carry more (their source, say).
    const { title, kind, formId, ranked, wording, items } = await entry.load();
    return { id: entry.id, title, kind, formId, ranked, wording, items };
  }

  /** The list one of mine was made from, which is what other people have. Any other id is its own. */
  originOf(listId: CollectionId): CollectionId {
    return this.engine.options.lists.get(listId)?.originId ?? listId;
  }

  /** My own list made from this one, if I have it. */
  personalCopy(originId: CollectionId): OwnList | null {
    const { lists } = this.engine.options;
    const isIt = (own: OwnList | null) => own?.originId === originId && own.visibility !== 'group';
    const same = lists.get(originId);
    return isIt(same) ? same : (lists.all().find(isIt) ?? null);
  }

  /** The same, or failing that a group's. */
  copyOf(originId: CollectionId): OwnList | null {
    return this.personalCopy(originId) ?? this.engine.options.lists.all().find((own) => own.originId === originId) ?? null;
  }

  /** My own list that a group's is linked to. */
  linkedTo(groupListId: CollectionId): OwnList | null {
    const { lists } = this.engine.options;
    const link = lists.get(groupListId)?.personalId;
    const own = link ? lists.get(link) : null;
    return own && own.visibility !== 'group' ? own : null;
  }

  /** As many lists of my own as one person may have, with those I have published. */
  hasRoomForList(me: Account): boolean {
    const mine = this.engine.options.lists.all().filter((own) => own.visibility !== 'group').length;
    return mine + me.published.length < CAPS.lists_each;
  }

  /** Every list a demo person keeps: starter lists, and community lists they like. */
  listsOf(person: DemoPerson): PersonList[] {
    const lists: PersonList[] = Object.entries(person.lists).map(([listId, list]) => ({
      listId,
      title: this.entry(listId)?.title ?? samples.get(listId)?.title ?? '',
      done: list!.done,
      itemCount: samples.get(listId)?.items.length ?? this.entry(listId)?.itemCount ?? 0,
      visibility: list!.visibility,
    }));
    // Lists shared with Rachel are the group's, not second ones of her own.
    const taken = new Set([...Object.keys(person.lists), ...(person.id === RACHEL ? listsWithRachel : [])]);
    for (const entry of this.engine.options.community) {
      if (taken.has(entry.id)) continue;
      const key = `${person.id}:${entry.id}`;
      const likes =
        entry.authorId === person.id || entry.interests.some((id) => person.interests.includes(id));
      if (!likes || fraction(`${key}#keeps`) > 0.6) continue;
      const within = BEEN_TO[entry.id];
      lists.push({
        listId: entry.id,
        title: entry.title,
        done: (0.1 + fraction(`${key}#done`) * 0.7) * (within ? within.size / entry.itemCount : 1),
        itemCount: entry.itemCount,
        visibility: person.profileVisibility === 'private' ? 'private' : 'friends',
      });
    }
    return lists;
  }

  viewerOf(me: Account, ownerId: string): Viewer {
    return { relationship: this.relationship(me, ownerId) };
  }

  visibleLists(me: Account, person: DemoPerson): PersonList[] {
    const viewer = this.viewerOf(me, person.id);
    return this.listsOf(person).filter((list) => canSeeTracker(viewer, list.visibility));
  }

  /** One of someone's lists, if I may see it. Otherwise it does not exist. */
  visibleList(me: Account, ownerId: string, listId: CollectionId): { person: DemoPerson; list: PersonList } {
    const person = demoPerson(ownerId);
    const list = person && this.visibleLists(me, person).find((one) => one.listId === listId);
    if (!person || !list) throw notFound();
    return { person, list };
  }

  doneCount(list: PersonList): number {
    return Math.round(list.done * list.itemCount);
  }

  async summary(list: PersonList): Promise<SharedListSummary> {
    const entry = this.entry(list.listId);
    const collection = entry ?? samples.get(list.listId)!;
    return {
      listId: list.listId,
      title: list.title,
      kind: collection.kind,
      formId: collection.formId,
      wording: collection.wording,
      doneCount: this.doneCount(list),
      itemCount: list.itemCount,
      inCommon: this.copyOf(list.listId) !== null,
    };
  }

  /**
   * What a demo person has done on a list, and when. Always the same for the
   * same person and list: a few in the last month, the rest over three years.
   */
  progress(personId: string, list: PersonList, items: readonly Item[]): Record<ItemId, DoneEntry> {
    const key = (id: string, what: string) => fraction(`${personId}:${list.listId}:${id}#${what}`);
    const likely = BEEN_TO[list.listId];
    const done = [...items]
      .map(({ id }) => ({ id, order: key(id, 'order') + (likely && !likely.has(id) ? 1 : 0) }))
      .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1))
      .slice(0, Math.round(list.done * items.length));
    const recent = 1 + Math.floor(fraction(`${personId}:${list.listId}#recent`) * 4);

    return Object.fromEntries(
      done.map(({ id }, index) => {
        const spread = key(id, 'when');
        const daysAgo = index < recent ? 0.3 + spread * 27 : 30 + spread * 1000;
        const feeling = key(id, 'feeling');
        const entry: DoneEntry = {
          status: 'done',
          doneAt: new Date(this.engine.data.demoEpoch - daysAgo * DAY).toISOString(),
        };
        if (feeling < 0.75) entry.sentiment = feeling < 0.35 ? 'loved' : feeling < 0.65 ? 'liked' : 'meh';
        return [id, entry];
      }),
    );
  }

  /** When a demo person earned a badge: the one in the feed lately, the rest within the year. */
  badgeAt({ id, badgeId: latest }: DemoPerson, badgeId: string): string {
    const daysAgo =
      badgeId === latest ? 1 + fraction(`${id}#badge`) * 20 : 30 + fraction(`${id}#${badgeId}`) * 330;
    return new Date(this.engine.data.demoEpoch - daysAgo * DAY).toISOString();
  }

  /** Dates say what someone was doing and when, so they go only with shared activity. */
  badgesOf(person: DemoPerson): ProfileBadge[] {
    return Object.entries(person.badges).map(([badgeId, tier]) => ({
      badgeId,
      tier,
      ...(person.shareActivity ? { at: this.badgeAt(person, badgeId) } : {}),
    }));
  }

  // --- Groups --------------------------------------------------------------------------

  /** A group I am a member of. Any other group does not exist. */
  group(me: Account, groupId: string): StoredGroup {
    const group = me.groups.find((one) => one.id === groupId);
    if (!group?.members.some((member) => member.userId === me.id)) throw notFound();
    return group;
  }

  groupList(group: StoredGroup, listId: CollectionId): StoredGroupList {
    const list = group.lists.find((one) => one.listId === listId);
    if (!list) throw notFound();
    return list;
  }

  /**
   * Bring the group's lists and those on this device into step: what is ticked, what is
   * on them, and which of my own they are linked to. Every member has every one of them
   * here, so that a group's list opens as any other does.
   */
  syncGroup(me: Account, group: StoredGroup): void {
    const { lists } = this.engine.options;
    for (const own of lists.all()) {
      if (own.visibility === 'group' && own.groupId === group.id) this.addToGroup(me, group, own);
    }
    const joinedAt = group.members.find((one) => one.userId === me.id)?.joinedAt ?? this.engine.iso();
    for (const shared of group.lists) {
      const own = this.onDevice(me, group, shared);
      if (!own) continue;
      const since = shared.since && shared.since > joinedAt ? shared.since : joinedAt;
      const inStep = new Set(shared.inStep);
      const mine: Record<ItemId, string> = {};
      for (const { itemId, status, doneAt, from } of Object.values(own.tracker.entries)) {
        if (status !== 'done') continue;
        const tick = ownValue(shared.ticks, itemId);
        // What came with an example list is not something I did, so the group is
        // not told that I did. It is only kept in step if it is there already.
        if (from && !tick && !inStep.has(itemId)) continue;
        // Accounts made when the examples were put down to me.
        if (from && tick?.by === me.id && group.id === RACHEL_GROUP) {
          shared.ticks[itemId] = { ...tick, by: RACHEL };
          this.engine.touch();
        }
        mine[itemId] = doneAt ?? this.engine.iso();
      }
      const next = reconcileShared(shared.ticks, mine, shared.inStep, me.id);
      // How the thing is counted is up to the list that counts it.
      const counting = this.linkedTo(shared.listId) ?? own;
      const lookedBackOn = looksBack(counting.collection, counting.tracker);
      for (const { itemId, doneAt } of next.own) {
        const tick = ownValue(next.ticks, itemId);
        lists.setDone(shared.listId, itemId, doneAt, {
          byAnother: tick?.by !== me.id,
          notMine: tick !== undefined && !countsForMember(tick, me.id, since, lookedBackOn),
          early: tick !== undefined && tick.by !== me.id && Date.parse(tick.at) <= Date.parse(since),
        });
      }
      const changed = JSON.stringify([shared.ticks, shared.inStep]) !== JSON.stringify([next.ticks, next.inStep]);
      shared.ticks = next.ticks;
      shared.inStep = next.inStep;
      if (this.keepSnapshot(shared, own) || changed) this.engine.touch();
    }
  }

  /** A group's list as it is on this device: put there if it is not, and linked to one of my own if I have one and never said otherwise. */
  private onDevice(me: Account, group: StoredGroup, shared: StoredGroupList): OwnList | null {
    const { lists } = this.engine.options;
    const known = lists.get(shared.listId);
    const isHere = known?.visibility === 'group' && known.groupId === group.id;
    // Until 31 December 2026 a group's list was one of somebody's own. Where it was mine and
    // shared with this group, that one is the group's now. Otherwise the group's gets its own id.
    const isOld = shared.originId === undefined;
    const originId = shared.originId ?? known?.originId ?? shared.listId;
    if (!isHere && (known || isOld)) this.giveOwnId(me, group, shared);
    if (isOld) {
      shared.originId = originId;
      shared.since = this.engine.iso();
      this.engine.touch();
    }
    if (!isHere) {
      const sample = samples.get(originId);
      const collection = shared.snapshot ?? (sample && plain(sample));
      if (!collection) return null;
      shared.inStep = [];
      lists.addGroupList({ ...collection, id: shared.listId }, { groupId: group.id, originId });
      this.engine.touch();
    }
    if (lists.get(shared.listId)?.personalId === undefined) {
      const personal = this.personalCopy(originId);
      if (personal) lists.link(shared.listId, personal.collection.id);
    }
    return lists.get(shared.listId);
  }

  /** What is said about it goes with it. */
  private giveOwnId(me: Account, group: StoredGroup, shared: StoredGroupList): void {
    const before = shared.listId;
    shared.listId = this.engine.id('shared');
    const move = (target: CommentTarget): CommentTarget =>
      target.on === 'item' && 'groupId' in target && target.groupId === group.id && target.listId === before
        ? { ...target, listId: shared.listId }
        : target;
    me.comments = me.comments.map((one) => ({ ...one, target: move(one.target) }));
    me.planned = me.planned.map((event) => (event.does === 'reply' ? { ...event, target: move(event.target) } : event));
    this.engine.touch();
  }

  /** Keep the group's copy of the items up to date with what is on this device. */
  private keepSnapshot(shared: StoredGroupList, own: OwnList): boolean {
    const snapshot = plain({ ...own.collection, items: allItems(own.collection, own.tracker) });
    // Until something on it is changed, a starter list is read from the app itself.
    const sample = samples.get(shared.originId ?? shared.listId);
    const kept = shared.snapshot ?? (sample && { ...plain(sample), id: shared.listId });
    if (JSON.stringify(snapshot) === JSON.stringify(kept)) return false;
    shared.snapshot = snapshot;
    return true;
  }

  /** A list on this device that says it is this group's, and that the group does not know. */
  private addToGroup(me: Account, group: StoredGroup, { collection: { id }, originId }: OwnList): void {
    if (group.lists.some((list) => list.listId === id)) return;
    group.lists.push({ listId: id, originId, since: this.engine.iso(), addedBy: me.id, ticks: {}, inStep: [] });
    this.engine.touch();
  }

  /**
   * Who in the group has done what themselves, on a list of their own that is linked to
   * the group's: the person and the day. Not anybody blocked, nor from a list that is Private.
   */
  async doneThemselves(me: Account, group: StoredGroup, shared: StoredGroupList, items: readonly Item[]): Promise<Record<ItemId, { person: PersonCard; at: string }[]>> {
    const originId = shared.originId ?? shared.listId;
    const rows: { person: PersonCard; dates: Record<ItemId, string> }[] = [];
    for (const { userId } of group.members) {
      const person = this.card(me, userId);
      if (!person) continue;
      if (userId === me.id) {
        const own = this.linkedTo(shared.listId);
        if (own && canTellGroups(own.visibility)) rows.push({ person, dates: doneThemselves(own.tracker) });
        continue;
      }
      const own = await this.theirOwn(userId, originId);
      if (!own) continue;
      const dates = Object.entries(own).flatMap(([itemId, { doneAt }]) => {
        // What the group had done by then came to their list from the group's.
        const tick = ownValue(shared.ticks, itemId);
        return tick && tick.at <= doneAt ? [] : [[itemId, doneAt] as const];
      });
      rows.push({ person, dates: Object.fromEntries(dates) });
    }
    rows.sort((a, b) => byName(a.person, b.person));
    return Object.fromEntries(items.flatMap(({ id }) => {
      const those = rows.flatMap(({ person, dates }) => {
        const at = ownValue(dates, id);
        return at ? [{ person, at }] : [];
      });
      return those.length > 0 ? [[id, those]] : [];
    }));
  }

  /** What a demo person has done on their own list like a group's. Null without one, or when it is Private. */
  private async theirOwn(userId: string, originId: CollectionId): Promise<Record<ItemId, DoneEntry> | null> {
    const who = demoPerson(userId);
    const list = who && this.listsOf(who).find((one) => one.listId === originId);
    if (!list || !canTellGroups(list.visibility)) return null;
    const original = await this.original(originId);
    return original && this.progress(userId, list, original.items);
  }

  /**
   * How everybody in the group rated what is on its list, and what they wrote: `wordsForGroup`
   * for me, and made up for the demo people. Not anybody blocked.
   */
  async words(me: Account, group: StoredGroup, shared: StoredGroupList, items: readonly Item[]): Promise<Record<ItemId, GroupWords[]>> {
    const originId = shared.originId ?? shared.listId;
    const rows: { person: PersonCard; words: Record<ItemId, Words> }[] = [];
    for (const { userId } of group.members) {
      const person = this.card(me, userId);
      if (!person) continue;
      if (userId === me.id) {
        const here = this.engine.options.lists.get(shared.listId);
        const own = this.linkedTo(shared.listId);
        if (here) rows.push({ person, words: wordsForGroup(here.tracker, own && canTellGroups(own.visibility) ? own.tracker : null) });
        continue;
      }
      const own = await this.theirOwn(userId, originId);
      const done = new Map(Object.entries(own ?? {}).map(([itemId, { sentiment }]) => [itemId, sentiment ?? null]));
      // What the group did, as far as they have had the time to say how it was.
      for (const [itemId, { at }] of Object.entries(shared.ticks)) {
        if (!done.has(itemId) && Date.parse(at) <= this.engine.data.demoEpoch) done.set(itemId, feelingAbout(`${userId}:${originId}:${itemId}`));
      }
      rows.push({ person, words: demoWords(person, originId, done) });
    }
    rows.sort((a, b) => byName(a.person, b.person));
    return Object.fromEntries(items.flatMap(({ id }) => {
      const those = rows.flatMap(({ person, words }) => {
        const said = ownValue(words, id);
        return said ? [{ person, ...said }] : [];
      });
      return those.length > 0 ? [[id, those]] : [];
    }));
  }

  /** What a new account finds: friends to start with, one group, one invitation. */
  welcomeGroups(me: Account): StoredGroup[] {
    const epoch = this.engine.data.demoEpoch;
    const ago = (days: number) => new Date(epoch - days * DAY).toISOString();
    const pubs = samples.get('pubs')?.items ?? [];
    const walkers = [PRIYA, JOSS];
    // Rachel did it all, unless the examples are being shown as my own history.
    const mineToo = (listId: CollectionId, itemId: ItemId) =>
      this.engine.options.lists.get(listId)?.mine.entries[itemId]?.status === 'done';
    return [
      {
        id: RACHEL_GROUP,
        name: 'Rachel and you',
        ownerId: RACHEL,
        members: [
          { userId: RACHEL, joinedAt: ago(700) },
          { userId: me.id, joinedAt: ago(0) },
        ],
        invites: [],
        lists: [...listsWithRachel.map((listId) => ({
          listId,
          originId: listId,
          addedBy: RACHEL,
          ticks: Object.fromEntries(
            (sampleSeeds[listId]?.done ?? []).map((done, index): [ItemId, SharedTick] => [
              done.itemId,
              { by: index % 2 === 1 && mineToo(listId, done.itemId) ? me.id : RACHEL, at: done.doneAt < ago(0) ? done.doneAt : ago(0) },
            ]),
          ),
          inStep: [],
        })), {
          listId: RACHEL_PUBS,
          originId: 'pubs',
          addedBy: RACHEL,
          // Some of those that are ticked on the example too: they went together.
          ticks: Object.fromEntries(
            (sampleSeeds.pubs?.done ?? []).slice(0, PUBS_TOGETHER).map((done): [ItemId, SharedTick] => [
              done.itemId, { by: RACHEL, at: done.doneAt < ago(0) ? done.doneAt : ago(0) },
            ]),
          ),
          inStep: [],
        }],
      },
      {
        id: PUB_WALK_GROUP,
        name: 'Sunday pub walk',
        ownerId: PRIYA,
        members: walkers.map((userId, index) => ({ userId, joinedAt: ago(60 - index) })),
        invites: [{ userId: me.id, invitedBy: PRIYA, at: ago(0) }],
        lists: [
          {
            listId: WALK_PUBS,
            originId: 'pubs',
            addedBy: PRIYA,
            ticks: Object.fromEntries(
              pubs.filter((pub) => fraction(`walk:${pub.id}`) < 0.25).map((pub, index): [ItemId, SharedTick] => [
                pub.id,
                { by: walkers[index % 2]!, at: ago(5 + index * 7) },
              ]),
            ),
            inStep: [],
          },
        ],
      },
    ];
  }
}

const plain = ({ sharedWith: _name, ...collection }: Collection): Collection => collection;

export const byName = (a: PersonCard, b: PersonCard) => a.displayName.localeCompare(b.displayName);

export function cardOf(person: DemoPerson): PersonCard {
  const { id, username, displayName, avatarId, titleId } = person;
  return { id, username, displayName, avatarId, titleId };
}
