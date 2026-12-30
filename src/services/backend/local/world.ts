/**
 * Questions about people and lists that several areas ask, all answered from
 * one account's point of view. Visibility always comes from `@/core`.
 */
import {
  allItems,
  canSeeCard,
  canSeeTracker,
  reconcileShared,
  type Collection,
  type CollectionId,
  type Item,
  type ItemId,
  type ListVisibility,
  type Relationship,
  type Sentiment,
  type SharedTick,
  type Viewer,
} from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import type { PersonCard, ProfileBadge, SharedListSummary, Standing } from '../types';
import type { CommunityIndexEntry } from './community';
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
    return group?.snapshot ?? (await this.original(listId));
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
      inCommon: this.engine.options.lists.get(list.listId) !== null,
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
   * Bring the group's ticks and my own copy into step (if my copy is shared
   * with this group), and pick up a list shared from the list screen.
   */
  syncGroup(me: Account, group: StoredGroup): void {
    const { lists } = this.engine.options;
    for (const own of lists.all()) {
      if (own.visibility === 'group' && own.groupId === group.id) this.addToGroup(me, group, own.collection.id);
    }
    for (const shared of group.lists) {
      const own = lists.get(shared.listId);
      if (own?.visibility !== 'group' || own.groupId !== group.id) {
        // Not linked (any more): a later link starts by combining both sides.
        if (shared.inStep.length > 0) {
          shared.inStep = [];
          this.engine.touch();
        }
        continue;
      }
      const isMine = (itemId: ItemId) => own.mine.entries[itemId]?.status === 'done';
      const mine: Record<ItemId, string> = {};
      const inStep = new Set(shared.inStep);
      for (const { itemId, status, doneAt } of Object.values(own.tracker.entries)) {
        if (status !== 'done') continue;
        const tick = ownValue(shared.ticks, itemId);
        // What came with an example list is not something I did, so the group is
        // not told that I did. It is only kept in step if it is there already.
        if (!isMine(itemId) && !tick && !inStep.has(itemId)) continue;
        // Accounts made when the examples were put down to me.
        if (!isMine(itemId) && tick?.by === me.id && group.id === RACHEL_GROUP) {
          shared.ticks[itemId] = { ...tick, by: RACHEL };
          this.engine.touch();
        }
        mine[itemId] = doneAt ?? this.engine.iso();
      }
      const next = reconcileShared(shared.ticks, mine, shared.inStep, me.id);
      for (const { itemId, doneAt } of next.own) {
        const by = ownValue(next.ticks, itemId)?.by;
        lists.setDone(shared.listId, itemId, doneAt, by !== undefined && by !== me.id);
      }
      const before = Object.keys(shared.ticks).sort().join();
      const changed = before !== Object.keys(next.ticks).sort().join();
      const stepChanged = [...shared.inStep].sort().join() !== [...next.inStep].sort().join();
      shared.ticks = next.ticks;
      shared.inStep = next.inStep;
      const snapshotChanged = this.keepSnapshot(shared, own);
      if (changed || stepChanged || snapshotChanged) this.engine.touch();
    }
  }

  /** Keep the group's copy of the items up to date with mine. */
  private keepSnapshot(shared: StoredGroupList, own: OwnList): boolean {
    const plain = ({ sharedWith: _name, ...collection }: Collection): Collection => collection;
    const snapshot = plain({ ...own.collection, items: allItems(own.collection, own.tracker) });
    // Until something on it is changed, a starter list is read from the app itself.
    const sample = samples.get(shared.listId);
    const kept = shared.snapshot ?? (sample && plain(sample));
    if (JSON.stringify(snapshot) === JSON.stringify(kept)) return false;
    shared.snapshot = snapshot;
    return true;
  }

  addToGroup(me: Account, group: StoredGroup, listId: CollectionId): void {
    if (group.lists.some((list) => list.listId === listId)) return;
    group.lists.push({ listId, addedBy: me.id, ticks: {}, inStep: [] });
    this.engine.touch();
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
        lists: listsWithRachel.map((listId) => ({
          listId,
          addedBy: RACHEL,
          ticks: Object.fromEntries(
            (sampleSeeds[listId]?.done ?? []).map((done, index): [ItemId, SharedTick] => [
              done.itemId,
              { by: index % 2 === 1 && mineToo(listId, done.itemId) ? me.id : RACHEL, at: done.doneAt < ago(0) ? done.doneAt : ago(0) },
            ]),
          ),
          inStep: [],
        })),
      },
      {
        id: PUB_WALK_GROUP,
        name: 'Sunday pub walk',
        ownerId: PRIYA,
        members: walkers.map((userId, index) => ({ userId, joinedAt: ago(60 - index) })),
        invites: [{ userId: me.id, invitedBy: PRIYA, at: ago(0) }],
        lists: [
          {
            listId: 'pubs',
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

export const byName = (a: PersonCard, b: PersonCard) => a.displayName.localeCompare(b.displayName);

export function cardOf(person: DemoPerson): PersonCard {
  const { id, username, displayName, avatarId, titleId } = person;
  return { id, username, displayName, avatarId, titleId };
}
