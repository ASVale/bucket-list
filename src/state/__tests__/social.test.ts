import { act, renderHook, waitFor } from '@testing-library/react-native';

import { setBackend } from '@/services/backend';
import { socialCache } from '@/services/backend/cache';
import { MINA, OLA, RACHEL } from '@/services/backend/local/people';
import { good, join, setUp, type Setup } from '@/services/backend/testing';
import type { CommentTarget, PersonCard, PutInGroup } from '@/services/backend/types';

import { useSession } from '../session';
import { useStore } from '../store';
import {
  communityActions,
  showNewList,
  friendActions,
  groupActions,
  groupListActions,
  useCommentCounts,
  useComments,
  useCommunity,
  useCommunityList,
  useFeed,
  useFriends,
  useGroupProgress,
  useGroups,
  usePeopleSearch,
  useProfile,
  useRequests,
  useSuggestions,
} from '../social';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let t: Setup;
let offline = false;

beforeEach(async () => {
  offline = false;
  t = setUp({ isOffline: () => offline });
  setBackend(t.backend);
  socialCache.clear();
  await join(t);
  useSession.setState({ status: 'loading', session: null, profile: null });
  await useSession.getState().start();
});
afterEach(async () => {
  offline = false;
  await act(async () => {
    await useSession.getState().signOut();
  });
});

const ola: PersonCard = {
  id: OLA, username: 'ola_bakes', displayName: 'Ola Finch', avatarId: null, titleId: null,
};
const recipes: CommentTarget = { on: 'community-list', listId: 'recipes' };

it('goes from loading to ready', async () => {
  const { result } = await renderHook(() => useFriends());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.data).toHaveLength(3);
});

it('says when there is nothing, and does not ask for too short a search', async () => {
  const requests = await renderHook(() => useRequests());
  await waitFor(() => expect(requests.result.current.status).toBe('empty'));
  const search = await renderHook((text: string) => usePeopleSearch(text), { initialProps: 'm' });
  expect(search.result.current).toMatchObject({ status: 'loading', data: undefined, refreshing: false });
  await search.rerender('@Marcus');
  await waitFor(() => expect(search.result.current.data).toHaveLength(1));
});

it('says when it failed, recovers, and keeps old data if a refresh fails', async () => {
  offline = true;
  const { result } = await renderHook(() => useGroups());
  await waitFor(() => expect(result.current.status).toBe('error'));
  expect(result.current.error).toEqual({ kind: 'offline' });
  offline = false;
  await act(() => result.current.refresh());
  expect(result.current).toMatchObject({ status: 'ready', error: null });
  offline = true;
  await act(() => result.current.refresh());
  expect(result.current).toMatchObject({ status: 'ready', error: { kind: 'offline' } });
});

it('loads more of the feed, and keeps its length when refreshed', async () => {
  const { result } = await renderHook(() => useFeed());
  await waitFor(() => expect(result.current.items).toHaveLength(20));
  expect(result.current.hasMore).toBe(true);
  await act(async () => {
    await Promise.all([result.current.loadMore(), result.current.loadMore()]);
  });
  const { length } = result.current.items;
  expect(length).toBeGreaterThan(20);
  expect(new Set(result.current.items.map((one) => one.id)).size).toBe(length);
  await act(() => result.current.refresh());
  expect(result.current.items).toHaveLength(length);
});

it('uses one answer for the same community filter, however it is written', async () => {
  const browse = jest.spyOn(t.backend.community, 'browse');
  const first = await renderHook(() => useCommunity({ interests: ['films', 'pubs'] }));
  const second = await renderHook(() => useCommunity({ interests: ['pubs', 'films'], sort: 'new' }));
  await waitFor(() => expect(first.result.current.status).toBe('ready'));
  expect(second.result.current.items).toBe(first.result.current.items);
  expect(browse).toHaveBeenCalledTimes(1);
});

describe('comments', () => {
  it('appear at once, then for real', async () => {
    const { result } = await renderHook(() => useComments(recipes));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    let sent!: ReturnType<typeof result.current.add>;
    await act(async () => {
      sent = result.current.add('Lovely crumble');
      expect(socialCache.read<{ items: unknown[] }>('comments/community:recipes').data!.items[0]).toMatchObject({
        body: 'Lovely crumble', pending: true, author: { username: 'alex_t' },
      });
      await sent;
    });
    const comment = await good(sent);
    expect(result.current.items[0]).toEqual(comment);
    expect(result.current.items).toHaveLength(5);

    await act(async () => void (await result.current.remove(comment.id)));
    expect(result.current.items).toHaveLength(4);
  });

  it('disappear again if they are refused', async () => {
    const { result } = await renderHook(() => useComments(recipes));
    await waitFor(() => expect(result.current.items).toHaveLength(4));
    offline = true;
    await act(async () => {
      expect(await result.current.add('Lost')).toEqual({ ok: false, error: { kind: 'offline' } });
    });
    expect(result.current.items).toHaveLength(4);
  });

  it('never flash up when they are not valid', async () => {
    const add = jest.spyOn(t.backend.comments, 'add');
    const { result } = await renderHook(() => useComments(recipes));
    await act(async () => {
      expect(await result.current.add('  ')).toEqual({
        ok: false, error: { kind: 'invalid', fields: { body: 'empty' } },
      });
    });
    expect(add).not.toHaveBeenCalled();
  });

  it('come back if they could not be reported', async () => {
    const { result } = await renderHook(() => useComments(recipes));
    await waitFor(() => expect(result.current.items).toHaveLength(4));
    const { id } = result.current.items[0]!;
    await act(async () => void (await result.current.report(id, 'spam', 'x'.repeat(501))));
    await waitFor(() => expect(result.current.items).toHaveLength(4));
    await act(async () => void (await result.current.report(id, 'spam')));
    expect(result.current.items).toHaveLength(3);
  });
});

describe('friend requests', () => {
  it('show as sent at once, everywhere', async () => {
    const requests = await renderHook(() => useRequests());
    const profile = await renderHook(() => useProfile(OLA));
    const suggestions = await renderHook(() => useSuggestions());
    await waitFor(() => expect(requests.result.current.data).toBeDefined());
    await waitFor(() => expect(profile.result.current.data?.standing).toBe('none'));
    await waitFor(() => expect(suggestions.result.current.data).toBeDefined());

    await act(async () => {
      const sent = friendActions.sendRequest(ola);
      expect(socialCache.read<{ sent: unknown[] }>('friends/requests').data!.sent).toHaveLength(1);
      expect(socialCache.read<{ standing: string }>(`profile/${OLA}`).data!.standing).toBe('request-sent');
      expect(await good(sent)).toBe('request-sent');
    });
    await waitFor(() => expect(requests.result.current.data!.sent[0]!.person.username).toBe('ola_bakes'));
    expect(suggestions.result.current.data!.some((one) => one.person.id === OLA)).toBe(false);
  });

  it('are taken back if refused', async () => {
    const { result } = await renderHook(() => useRequests());
    await waitFor(() => expect(result.current.status).toBe('empty'));
    await act(async () => {
      const refusal = await friendActions.sendRequest({ ...ola, id: 'nobody' });
      expect(refusal).toEqual({ ok: false, error: { kind: 'not-found' } });
    });
    await waitFor(() => expect(result.current.status).toBe('empty'));
  });

  it('arrive while a screen is open', async () => {
    const { result } = await renderHook(() => useRequests());
    await waitFor(() => expect(result.current.status).toBe('empty'));
    t.clock.now += 16_000;
    // Any call notices what is due; the app would be woken by its timer.
    await act(async () => void (await t.backend.interests.list()));
    await waitFor(() => expect(result.current.data!.received.map((one) => one.person.id)).toEqual([MINA]));
  });
});

it('ticks for a group at once, with my name on it', async () => {
  const { result } = await renderHook(() => useGroupProgress('group-rachel', 'films'));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.data!.ticks['past-lives']!.by!.id).toBe(RACHEL);
  await act(async () => {
    const ticked = result.current.setTick('alien', true);
    const shown = socialCache.read<{ ticks: Record<string, unknown> }>('groups/group-rachel/progress/films');
    expect(shown.data!.ticks).toHaveProperty('alien');
    await good(ticked);
  });
  expect(result.current.data!.ticks.alien!.by!.username).toBe('alex_t');
  await act(async () => void (await result.current.setTick('nope', true)));
  await waitFor(() => expect(result.current.data!.ticks).not.toHaveProperty('nope'));
});

it('puts a list of mine in a group, and says what a tick there also ticked', async () => {
  const { id: groupId } = await good(groupActions.create('Pudding club'));
  let put: PutInGroup;
  await act(async () => {
    put = await good(groupListActions.add(groupId, 'swims'));
  });
  expect(put!).toMatchObject({ added: true, personalId: 'swims' });
  const { result } = await renderHook(() => useGroupProgress(groupId, put.listId));
  await waitFor(() => expect(result.current.status).toBe('ready'));
  expect(result.current.data!.ticks).toEqual({});
  const own = t.lists.get('swims')!;
  const itemId = own.collection.items.find(({ id }) => own.tracker.entries[id]?.status !== 'done')!.id;
  await act(async () => {
    expect(await good(result.current.setTick(itemId, true))).toMatchObject({
      alsoTicked: { listId: 'swims', title: own.collection.title, itemId },
    });
  });
  expect(t.lists.get('swims')!.tracker.entries[itemId]).toMatchObject({ status: 'done', viaGroup: put!.listId });
});

it('counts the comments on each thing on a group’s list', async () => {
  const counts = await renderHook(() => useCommentCounts('group-rachel', 'films'));
  await waitFor(() => expect(counts.result.current.status).toBe('ready'));
  const before = counts.result.current.data!.alien ?? 0;
  const comments = await renderHook(() => useComments({ on: 'item', groupId: 'group-rachel', listId: 'films', itemId: 'alien' }));
  await waitFor(() => expect(['ready', 'empty']).toContain(comments.result.current.status));
  await act(async () => void (await good(comments.result.current.add('Tonight?'))));
  await waitFor(() => expect(counts.result.current.data!.alien).toBe(before + 1));
  const none = await renderHook(() => useCommentCounts(null, 'films'));
  expect(none.result.current.data ?? {}).toEqual({});
});

it('asks for a new list to be seen by everyone, and leaves it as it is where nobody can be asked', async () => {
  const wording = { done: 'done', todo: 'to do', noun: 'thing' };
  const make = (title: string) => useStore.getState().createList({ title, kind: 'queue', formId: 'plain', ranked: false, wording })!;
  const sees = (id: string) => useStore.getState().meta[id]!.visibility;
  const asked = jest.spyOn(groupActions, 'setVisibility').mockImplementation(async (id, to) => {
    useStore.getState().setVisibility(id, to);
    return { ok: true, value: null } as never;
  });
  const first = make('Hills');
  expect(sees(first)).toBe('groups');
  await showNewList(first);
  expect(sees(first)).toBe('public');
  // Private and groups are what the store makes it with: nothing to ask for.
  const mine = make('Mine');
  expect(await showNewList(mine, 'private')).toBeNull();
  expect(asked).toHaveBeenCalledTimes(1);
  useSession.setState({ status: 'guest', session: null, profile: null });
  expect(await showNewList(make('No account'))).toBeNull();
  expect(asked).toHaveBeenCalledTimes(1);
  asked.mockRestore();
});

it('reloads what an action changed', async () => {
  const groups = await renderHook(() => useGroups());
  const list = await renderHook(() => useCommunityList('demo-list-picnic'));
  await waitFor(() => expect(groups.result.current.data).toHaveLength(2));
  await waitFor(() => expect(list.result.current.data?.savedByYou).toBe(false));
  await act(async () => {
    await good(groupActions.create('Pudding club'));
    await good(communityActions.saveCopy('demo-list-picnic'));
  });
  await waitFor(() => expect(groups.result.current.data).toHaveLength(3));
  await waitFor(() => expect(list.result.current.data?.savedByYou).toBe(true));
  // Deleted on the list's own page, which knows nothing of the community.
  await act(async () => {
    t.lists.own.delete('demo-list-picnic');
    useStore.getState().deleteList('shopping');
  });
  await waitFor(() => expect(list.result.current.data?.savedByYou).toBe(false));
});

it('shows nothing of the last person after signing out', async () => {
  const { result } = await renderHook(() => useFriends());
  await waitFor(() => expect(result.current.data).toHaveLength(3));
  await act(async () => void (await useSession.getState().signOut()));
  expect(result.current).toMatchObject({ status: 'error', data: undefined, error: { kind: 'not-signed-in' } });
});
