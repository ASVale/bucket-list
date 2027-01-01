/**
 * Hooks for the social screens. Each one shows what is already known at once,
 * refreshes it quietly when old, and says which of four states it is in:
 *
 *   const feed = useFeed();
 *   if (feed.status === 'loading') …   nothing to show yet
 *   if (feed.status === 'error') …     feed.error says why; feed.refresh()
 *   if (feed.status === 'empty') …
 *   feed.items.map(…)                  'ready'
 *
 * When a refresh fails but there is older data, `status` stays `ready` and
 * `error` is set. `refresh` and `refreshing` are for pull-to-refresh.
 *
 * Actions return the backend's `Result` and need no refreshing afterwards.
 */
import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';

import { validateComment, type CollectionId, type FormId, type ItemId } from '@/core';
import { commentTargetKey, getBackend } from '@/services/backend';
import { socialCache, type CacheEntry } from '@/services/backend/cache';
import type {
  Activity,
  BackendError,
  Comment,
  CommentTarget,
  CommunityListDetail,
  CommunityListSummary,
  CommunityQuery,
  FriendRequest,
  FriendSuggestion,
  FriendWhoHasDone,
  FriendWithList,
  GroupMember,
  GroupProgress,
  GroupSummary,
  GroupTicked,
  Linkable,
  ListSharing,
  NewGroupList,
  Page,
  PersonCard,
  PersonProfile,
  PublishInput,
  ReportReason,
  Result,
  SharedProgress,
  Standing,
  UserId,
} from '@/services/backend/types';

import { myAvatar } from './myLook';
import { useSession } from './session';
import { useStore } from './store';

// A list added or deleted anywhere changes which community lists you have a copy of.
useStore.subscribe((now, before) => {
  if (now.lists === before.lists) return;
  if (Object.keys(now.lists).length !== Object.keys(before.lists).length) socialCache.invalidate('community/');
});

export type ResourceStatus = 'loading' | 'error' | 'empty' | 'ready';

export interface Resource<T> {
  status: ResourceStatus;
  data: T | undefined;
  error: BackendError | null;
  /** Asking again while showing what there is. */
  refreshing: boolean;
  refresh(): Promise<void>;
}

export interface PagedResource<T> extends Omit<Resource<Page<T>>, 'data'> {
  items: readonly T[];
  hasMore: boolean;
  loadingMore: boolean;
  /** Asked for with a button, never by scrolling: no list in the app is endless. False if it did not work. */
  loadMore(): Promise<boolean>;
}

// --- The two hooks everything else is made of ------------------------------------

const NOTHING: CacheEntry<never> = { data: undefined, error: null, loading: false };
const NOBODY: BackendError = { kind: 'not-signed-in' };
const NO_ITEMS: readonly never[] = [];

const myId = () => useSession.getState().session?.userId ?? '';

/** @param key null means there is nothing to load yet (an id not known, say) */
function useResource<T>(
  key: string | null,
  load: () => Promise<Result<T>>,
  isEmpty: (data: T) => boolean = (data) => Array.isArray(data) && data.length === 0,
): Resource<T> {
  const userId = useSession((state) => state.session?.userId);
  const signedOut = useSession((state) => state.status === 'signed-out');

  const subscribe = useCallback(
    (listener: () => void) => (key === null ? () => {} : socialCache.subscribe(key, listener)),
    [key],
  );
  const read = () => (key === null ? NOTHING : socialCache.read<T>(key));
  const entry = useSyncExternalStore(subscribe, read, read);

  const ask = useEffectEvent((which: string) => void socialCache.load(which, load));
  useEffect(() => {
    if (key !== null && userId) ask(key);
  }, [key, userId]);

  const { data, loading } = entry;
  const error = signedOut ? NOBODY : entry.error;
  const status: ResourceStatus =
    data === undefined ? (error ? 'error' : 'loading') : isEmpty(data) ? 'empty' : 'ready';
  return {
    status,
    data,
    error,
    refreshing: loading && data !== undefined,
    refresh: async () => {
      if (key !== null) await socialCache.load(key, load, { force: true });
    },
  };
}

/** Pages being fetched, so that a double tap asks for each only once. */
const loadingPages = new Set<string>();

function usePaged<T extends { id: string }>(
  key: string | null,
  loadPage: (cursor: string | null) => Promise<Result<Page<T>>>,
): PagedResource<T> {
  const [loadingMore, setLoadingMore] = useState(false);

  /** From the top, but no fewer than are on screen, so the list does not jump. */
  const reload = async (): Promise<Result<Page<T>>> => {
    const shown = (key && socialCache.read<Page<T>>(key).data?.items.length) || 0;
    let result = await loadPage(null);
    while (result.ok && result.value.nextCursor && result.value.items.length < shown) {
      const { items, nextCursor } = result.value;
      const more = await loadPage(nextCursor);
      if (!more.ok) break;
      result = { ok: true, value: { ...more.value, items: [...items, ...more.value.items] } };
    }
    return result;
  };
  const { data, ...resource } = useResource(key, reload, (page) => page.items.length === 0);

  const loadMore = async () => {
    const cursor = key && socialCache.read<Page<T>>(key).data?.nextCursor;
    if (!key || !cursor || loadingPages.has(key)) return true;
    const who = myId();
    loadingPages.add(key);
    setLoadingMore(true);
    const result = await loadPage(cursor);
    loadingPages.delete(key);
    setLoadingMore(false);
    if (!result.ok) return false;
    if (who !== myId()) return true;
    socialCache.mutate<Page<T>>(key, (page) => {
      // Refreshed meanwhile: this page may no longer follow on.
      if (page.nextCursor !== cursor) return page;
      const known = new Set(page.items.map((item) => item.id));
      return {
        items: [...page.items, ...result.value.items.filter((item) => !known.has(item.id))],
        nextCursor: result.value.nextCursor,
      };
    });
    return true;
  };

  return {
    ...resource,
    items: data?.items ?? NO_ITEMS,
    hasMore: Boolean(data?.nextCursor),
    loadingMore,
    loadMore,
  };
}

/** Things that look different once a friendship changes. */
function friendshipChanged(): void {
  for (const prefix of ['friends/', 'profile/', 'feed/', 'sharing/', 'comments/', 'community/', 'groups/']) {
    socialCache.invalidate(prefix);
  }
}

// --- Friends --------------------------------------------------------------------------

type Requests = { received: FriendRequest[]; sent: FriendRequest[] };

const LIST = 'friends/list';
const REQUESTS = 'friends/requests';
const SUGGESTIONS = 'friends/suggestions';
const BLOCKED = 'friends/blocked';

const withoutPerson = <T extends { person: PersonCard }>(rows: T[], id: UserId) =>
  rows.filter((row) => row.person.id !== id);

/** Show a change at once, then put everything back if the backend refuses. */
async function changeFriendship(
  id: UserId,
  standing: Standing,
  act: () => Promise<Result<Standing>>,
  extra: () => (() => void)[] = () => [],
): Promise<Result<Standing>> {
  const undo = [
    socialCache.mutate<PersonProfile>(`profile/${id}`, (profile) => ({ ...profile, standing })),
    socialCache.mutate<Requests>(REQUESTS, ({ received, sent }) => ({
      received: withoutPerson(received, id),
      sent: withoutPerson(sent, id),
    })),
    ...extra(),
  ];
  const result = await act();
  if (!result.ok) undo.reverse().forEach((putBack) => putBack());
  friendshipChanged();
  return result;
}

const addFriend = (person: PersonCard) => () => [
  socialCache.mutate<PersonCard[]>(LIST, (friends) => [
    ...friends.filter((friend) => friend.id !== person.id),
    person,
  ]),
];
const dropFriend = (id: UserId) => () => [
  socialCache.mutate<PersonCard[]>(LIST, (friends) => friends.filter((friend) => friend.id !== id)),
];

/** What can be done about another person. Needs no hook. */
export const friendActions = {
  /** Shown as sent straight away. The result is `friend` if they had asked first. */
  sendRequest: (person: PersonCard) =>
    changeFriendship(person.id, 'request-sent', () => getBackend().friends.sendRequest(person.id), () => [
      socialCache.mutate<Requests>(REQUESTS, (requests) => ({
        ...requests,
        sent: [{ person, sentAt: new Date().toISOString() }, ...requests.sent],
      })),
      socialCache.mutate<FriendSuggestion[]>(SUGGESTIONS, (rows) => withoutPerson(rows, person.id)),
    ]),
  accept: (person: PersonCard) =>
    changeFriendship(person.id, 'friend', () => getBackend().friends.accept(person.id), addFriend(person)),
  decline: (id: UserId) => changeFriendship(id, 'none', () => getBackend().friends.decline(id)),
  cancelRequest: (id: UserId) => changeFriendship(id, 'none', () => getBackend().friends.cancelRequest(id)),
  remove: (id: UserId) =>
    changeFriendship(id, 'none', () => getBackend().friends.remove(id), dropFriend(id)),
  block: (id: UserId) =>
    changeFriendship(id, 'blocked-by-you', () => getBackend().friends.block(id), dropFriend(id)),
  unblock: (id: UserId) => changeFriendship(id, 'none', () => getBackend().friends.unblock(id)),
  report: (id: UserId, reason: ReportReason, details?: string) =>
    getBackend().moderation.report({ type: 'user', id }, reason, details),
};

export function useFriends(): Resource<PersonCard[]> {
  return useResource(LIST, () => getBackend().friends.list());
}

/** `empty` when there are none either way. */
export function useRequests(): Resource<Requests> {
  return useResource(
    REQUESTS,
    () => getBackend().friends.requests(),
    ({ received, sent }) => received.length + sent.length === 0,
  );
}

export function useSuggestions(): Resource<FriendSuggestion[]> {
  return useResource(SUGGESTIONS, () => getBackend().friends.suggestions());
}

export function useBlocked(): Resource<PersonCard[]> {
  return useResource(BLOCKED, () => getBackend().friends.blocked());
}

/**
 * People by the start of their username. Pass text that has settled (wait a
 * moment after the last key), as searches are limited to 60 a minute.
 */
export function usePeopleSearch(text: string): Resource<PersonCard[]> {
  const prefix = text.trim().replace(/^@/, '').toLowerCase();
  return useResource(prefix.length < 2 ? null : `friends/search/${prefix}`, () =>
    getBackend().profiles.search(prefix),
  );
}

export function useProfile(id: UserId | undefined): Resource<PersonProfile> {
  return useResource(id ? `profile/${id}` : null, () => getBackend().profiles.byId(id!));
}

// --- Activity ----------------------------------------------------------------------------

export function useFeed(): PagedResource<Activity> {
  return usePaged('feed/friends', (cursor) => getBackend().activity.friendsFeed({ cursor }));
}

/** The user's own. Call `refresh` when the screen is shown, as ticks add to it. */
export function useMyActivity(): PagedResource<Activity> {
  return usePaged('feed/mine', (cursor) => getBackend().activity.mine({ cursor }));
}

// --- Community lists -------------------------------------------------------------------------

export type CommunityFilter = Omit<CommunityQuery, 'cursor' | 'limit'>;

export function useCommunity(filter: CommunityFilter = {}): PagedResource<CommunityListSummary> {
  const { interests = [], search = '', sort = 'new', authorId = null } = filter;
  // The same filter gives the same key, however the object was made.
  const key = JSON.stringify([[...interests].sort(), search.trim().toLowerCase(), sort, authorId]);
  return usePaged(`community/browse/${key}`, (cursor) =>
    getBackend().community.browse({ ...filter, cursor }),
  );
}

export function useCommunityList(id: string | undefined): Resource<CommunityListDetail> {
  return useResource(id ? `community/list/${id}` : null, () => getBackend().community.get(id!));
}

/** Friends doing a community list. `empty` for guests. */
export function useFriendsDoing(id: string | undefined): Resource<FriendWithList[]> {
  return useResource(id ? `community/friends/${id}` : null, () => getBackend().community.friendsDoing(id!));
}

async function andReload<T>(action: Promise<Result<T>>, ...prefixes: string[]): Promise<Result<T>> {
  const result = await action;
  if (result.ok) prefixes.forEach((prefix) => socialCache.invalidate(prefix));
  return result;
}

/** Whether there is somebody for others to see the lists of: a finished account, with its username and the age check done. */
export const canMeet = ({ status, onboarding }: ReturnType<typeof useSession.getState>): boolean =>
  status === 'signed-in' || (status === 'onboarding' && onboarding.username && onboarding.age);

/**
 * Every list somebody makes or adds starts as one that everyone can see (Alex, 1 January
 * 2027), unless they chose otherwise while making it. The store makes it for their groups
 * alone, and this asks for the rest: where there is no account or no signal, or its words
 * may not be shown to everybody, it stays as it was made. Null when there was nothing to ask.
 */
export async function showNewList(listId: CollectionId, to: ListSharing['visibility'] = 'public') {
  if ((to !== 'public' && to !== 'friends') || !canMeet(useSession.getState())) return null;
  return groupActions.setVisibility(listId, to);
}

export const communityActions = {
  /** Then go to `/list/${listId}`. */
  saveCopy: async (id: string, formId?: FormId) => {
    const result = await andReload(getBackend().community.saveCopy(id, formId), 'community/', 'profile/');
    // Waited for, so that it cannot undo something they choose for the list a moment later.
    if (result.ok && result.value.added) await showNewList(result.value.listId);
    return result;
  },
  publish: (listId: CollectionId, input: PublishInput) =>
    andReload(getBackend().community.publish(listId, input), 'community/', 'feed/mine'),
  unpublish: (id: string) => andReload(getBackend().community.unpublish(id), 'community/', 'feed/mine'),
  /** It then disappears from the user's community lists. */
  report: (id: string, reason: ReportReason, details?: string) =>
    andReload(getBackend().moderation.report({ type: 'community-list', id }, reason, details), 'community/'),
};

// --- Comments -----------------------------------------------------------------------------------

/** `pending` while it is still being sent: show it a little fainter. */
export type ShownComment = Comment & { pending?: true };

export interface CommentsResource extends PagedResource<ShownComment> {
  /** Shown at once, and taken away again if it is refused: keep the text until `ok`. */
  add(body: string): Promise<Result<Comment>>;
  remove(id: string): Promise<Result<null>>;
  report(id: string, reason: ReportReason, details?: string): Promise<Result<null>>;
}

const COUNTS = 'comments/counts/';
let sending = 0;

export function useComments(target: CommentTarget | null): CommentsResource {
  const userId = useSession((state) => state.session?.userId);
  const key = target && userId ? `comments/${commentTargetKey(target, userId)}` : null;
  const paged = usePaged<ShownComment>(key, (cursor) => getBackend().comments.list(target!, { cursor }));

  const change = (edit: (items: ShownComment[]) => ShownComment[]) =>
    key && socialCache.mutate<Page<ShownComment>>(key, (page) => ({ ...page, items: edit(page.items) }));

  /** Take one away now; ask again if the backend would not. */
  const takeAway = async (id: string, act: () => Promise<Result<null>>) => {
    change((items) => items.filter((item) => item.id !== id));
    const result = await act();
    if (key && !result.ok) socialCache.invalidate(key);
    if (result.ok) socialCache.invalidate(COUNTS);
    return result;
  };

  return {
    ...paged,
    add: async (input) => {
      const { profile } = useSession.getState();
      if (!target || !key || !profile?.username) return { ok: false, error: NOBODY };
      const checked = validateComment(input);
      if (!checked.ok) return { ok: false, error: { kind: 'invalid', fields: { body: checked.reason } } };

      const { id, username, titleId } = profile;
      const temporary: ShownComment = {
        id: `sending-${++sending}`,
        author: { id, username, displayName: profile.displayName || username, avatarId: myAvatar(), titleId },
        body: checked.value,
        createdAt: new Date().toISOString(),
        mine: true,
        canRemove: true,
        pending: true,
      };
      change((items) => [temporary, ...items]);
      const result = await getBackend().comments.add(target, input);
      change((items) => {
        const others = items.filter((item) => item.id !== temporary.id);
        if (!result.ok || others.some((item) => item.id === result.value.id)) return others;
        return [result.value, ...others];
      });
      if (result.ok) socialCache.invalidate(COUNTS);
      return result;
    },
    remove: (id) => takeAway(id, () => getBackend().comments.remove(id)),
    report: (id, reason, details) =>
      takeAway(id, () => getBackend().comments.report(id, reason, details)),
  };
}

/**
 * How many comments there are on each thing on a group's list, for the page that
 * shows them all: asked for once, not once for each. Null for any other list.
 */
export function useCommentCounts(groupId: string | null, listId: CollectionId): Resource<Record<ItemId, number>> {
  return useResource(
    groupId ? `${COUNTS}${groupId}/${listId}` : null,
    () => getBackend().comments.counts(groupId!, listId),
    (counts) => Object.keys(counts).length === 0,
  );
}

// --- Groups and sharing -----------------------------------------------------------------------------

export function useGroups(): Resource<GroupSummary[]> {
  return useResource('groups/list', () => getBackend().groups.mine());
}

export function useGroupMembers(groupId: string | undefined): Resource<GroupMember[]> {
  return useResource(groupId ? `groups/${groupId}/members` : null, () =>
    getBackend().groups.members(groupId!),
  );
}

/** What can be done with groups and sharing. Needs no hook. */
export const groupActions = {
  create: (name: string) => andReload(getBackend().groups.create(name), 'groups/'),
  rename: (groupId: string, name: string) => andReload(getBackend().groups.rename(groupId, name), 'groups/'),
  invite: (groupId: string, friendId: UserId) =>
    andReload(getBackend().groups.invite(groupId, friendId), 'groups/'),
  accept: (groupId: string) => andReload(getBackend().groups.accept(groupId), 'groups/', 'sharing/', 'feed/'),
  leave: (groupId: string) => andReload(getBackend().groups.leave(groupId), 'groups/', 'sharing/', 'feed/'),
  removeMember: (groupId: string, userId: UserId) =>
    andReload(getBackend().groups.removeMember(groupId, userId), 'groups/', 'sharing/'),
  /**
   * Who sees one of the person's own lists. Use this rather than the list store's
   * `setVisibility`: it checks. With a group it is `groupListActions.add`.
   */
  setVisibility: (listId: CollectionId, visibility: ListSharing['visibility'], groupId?: string) =>
    andReload(getBackend().sharing.setVisibility(listId, visibility, groupId), 'sharing/', 'groups/', 'comments/'),
};

/** Lists come and go, and with them what is counted, shared and said. */
const changeLists = <T>(action: Promise<Result<T>>) =>
  andReload(action, 'groups/', 'sharing/', 'comments/', 'community/', 'feed/');

/**
 * A group's lists: what each does, and what it refuses, is with `GroupListsArea` in
 * `src/services/backend/types.ts`. Everything else about one (its things, ticks, notes)
 * is done as on any list, with the list store. A tick there says if it ticked the
 * person's own list too: `const also = tick(listId, itemId)`, and `untick(also.listId,
 * also.itemId)` takes that one back for good.
 */
export const groupListActions = {
  add: (groupId: string, listId: CollectionId) => changeLists(getBackend().groupLists.add(groupId, listId)),
  addReadyMade: (groupId: string, communityId: string, formId?: FormId) =>
    changeLists(getBackend().groupLists.addReadyMade(groupId, communityId, formId)),
  create: (groupId: string, list: NewGroupList) => changeLists(getBackend().groupLists.create(groupId, list)),
  /** For everybody: ask first. `canTakeOut` in the group's summary says who may. */
  takeOut: (groupId: string, listId: CollectionId) => changeLists(getBackend().groupLists.takeOut(groupId, listId)),
  keepCopy: (groupId: string, listId: CollectionId) => changeLists(getBackend().groupLists.keepCopy(groupId, listId)),
  link: (groupId: string, listId: CollectionId, personalId: CollectionId | null) =>
    changeLists(getBackend().groupLists.link(groupId, listId, personalId)),
};

/** The person's own lists that a group's could be linked to. */
export function useLinkable(groupId: string | undefined, listId: CollectionId): Resource<Linkable[]> {
  return useResource(groupId ? `groups/${groupId}/linkable/${listId}` : null, () =>
    getBackend().groupLists.linkable(groupId!, listId),
  );
}

export function useSharing(listId: CollectionId | undefined): Resource<ListSharing> {
  return useResource(listId ? `sharing/list/${listId}` : null, () => getBackend().sharing.get(listId!));
}

export interface GroupProgressResource extends Resource<GroupProgress> {
  /** Tick or un-tick for everyone, shown at once. */
  setTick(itemId: ItemId, done: boolean): Promise<Result<GroupTicked>>;
}

/**
 * Who has ticked what on a group's list. After a tick made on the ordinary
 * list screen, call `refresh`.
 */
export function useGroupProgress(groupId: string | null, listId: CollectionId): GroupProgressResource {
  const key = groupId ? `groups/${groupId}/progress/${listId}` : null;
  const resource = useResource(key, () => getBackend().sharing.groupProgress(groupId!, listId));
  return {
    ...resource,
    setTick: async (itemId, done) => {
      const { profile } = useSession.getState();
      if (!key || !groupId || !profile?.username) return { ok: false, error: NOBODY };
      const { id, username, displayName, titleId } = profile;
      const undo = socialCache.mutate<GroupProgress>(key, (progress) => {
        const { [itemId]: before, ...others } = progress.ticks;
        const mine = { by: { id, username, displayName, avatarId: myAvatar(), titleId }, at: new Date().toISOString() };
        return { ...progress, ticks: done ? { ...others, [itemId]: before ?? mine } : others };
      });
      const result = await getBackend().sharing.setGroupTick(groupId, listId, itemId, done);
      if (result.ok) {
        const { alsoTicked: _said, ...progress } = result.value;
        socialCache.mutate<GroupProgress>(key, () => progress);
      } else undo();
      socialCache.invalidate('groups/list');
      return result;
    },
  };
}

/** The same, asked for once by something that reads many lists together. What `useGroupProgress` has already is used. */
export async function fetchGroupProgress(groupId: string, listId: CollectionId): Promise<CacheEntry<GroupProgress>> {
  const key = `groups/${groupId}/progress/${listId}`;
  await socialCache.load(key, () => getBackend().sharing.groupProgress(groupId, listId));
  return socialCache.read<GroupProgress>(key);
}

/** A friend's progress on a list, for comparing. */
export function useFriendProgress(
  friendId: UserId | undefined,
  listId: CollectionId | undefined,
): Resource<SharedProgress> {
  return useResource(friendId && listId ? `sharing/progress/${friendId}/${listId}` : null, () =>
    getBackend().sharing.friendProgress(friendId!, listId!),
  );
}

export function useFriendsWithList(listId: CollectionId | undefined): Resource<FriendWithList[]> {
  return useResource(listId ? `sharing/friends/${listId}` : null, () =>
    getBackend().sharing.friendsWithList(listId!),
  );
}

/** For the item sheet: which friends have done this. */
export function useFriendsWhoHaveDone(
  listId: CollectionId | undefined,
  itemId: ItemId | undefined,
): Resource<FriendWhoHasDone[]> {
  return useResource(listId && itemId ? `sharing/done/${listId}/${itemId}` : null, () =>
    getBackend().sharing.friendsWhoHaveDone(listId!, itemId!),
  );
}
