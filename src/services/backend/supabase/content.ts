/** Community lists, comments and activity. */
import {
  allItems, foldForSearch, INTERESTS, isOpenToOthers, PAGE_SIZE, paginate, validateComment, validateDescription, validateInterests,
  validateListTitle, validatePlainId,
  type FormId, type Item, type ListKind, type Page, type PageRequest, type Sentiment, type Wording,
} from '@/core';

import { isPublicBadge } from '../local/badges';
import type { CommunityIndexEntry } from '../local/community';
import { checkSize, isForm, publicItem, publicWording } from '../local/publicText';
import { invalid, need, notAllowed, notFound, Refusal } from '../local/refusal';
import { ownActivity } from '../ownActivity';
import type {
  Activity, ActivityArea, Comment, CommentsArea, CommentTarget, CommunityArea, CommunityListSummary, CommunityQuery, DataSource, ModerationArea,
} from '../types';
import { AlreadyThere, offline, run } from './ask';
import { friendsWith } from './groups';
import { isUuid, type Here } from './here';
import { card, iso, itemOf, type Names, type RawCard, type RawItem } from './shapes';

const limitOf = ({ limit = PAGE_SIZE.default }: PageRequest = {}): number =>
  Math.min(Math.max(Math.trunc(limit) || PAGE_SIZE.default, 1), PAGE_SIZE.max);
const badCursor = () => invalid('cursor', 'malformed');

/** Where a page ended, for what is newest first: the time, to the microsecond as the database has it, and the id. */
function after(cursor: string | null | undefined): { p_before: string | null; p_before_id: string | null } {
  if (!cursor) return { p_before: null, p_before_id: null };
  const [at = '', id = ''] = cursor.split('|');
  if (Number.isNaN(Date.parse(at)) || !isUuid(id)) throw badCursor();
  return { p_before: at, p_before_id: id };
}
/** One more than the page was asked for, to know whether there are others. */
function pageOf<R extends { id: string }, T>(rows: readonly R[], limit: number, atOf: (row: R) => string, make: (row: R) => T): Page<T> {
  const shown = rows.slice(0, limit);
  const last = shown[shown.length - 1];
  return { items: shown.map(make), nextCursor: rows.length > limit && last ? `${atOf(last)}|${last.id}` : null };
}

// --- Community lists ----------------------------------------------------------------------

interface RawCommunity {
  id: string;
  title: string;
  description: string;
  kind: ListKind;
  formId: FormId;
  ranked: boolean;
  wording: Wording;
  official: boolean;
  publishedAt: string;
  itemCount: number;
  interests: string[];
  author: RawCard | null;
  source: DataSource | null;
  saved: boolean;
  /** These two only on my own. */
  taken: number | null;
  tracker: string | null;
  items: RawItem[] | null;
}

const interestNames = new Map(INTERESTS.map(({ id, name }) => [id, name]));
/** The lists that ship with the app have no day of their own: they are from before anybody's. */
const SHIPPED_AT = new Date(0).toISOString();

export function createCommunity(here: Here) {
  const { ask, lists, needs } = here;
  /** Ready-made lists that I reported. */
  let hidden: { by: string; ids: Set<string> } | null = null;

  async function hiddenIds(): Promise<Set<string>> {
    const { id } = await here.member();
    if (hidden?.by === id) return hidden.ids;
    const rows = await ask.rows<{ ready_made_id: string }>((from) => from('reports').select('ready_made_id').not('ready_made_id', 'is', null));
    hidden = { by: id, ids: new Set(rows.map((row) => row.ready_made_id)) };
    return hidden.ids;
  }

  const shipped = (entry: CommunityIndexEntry): CommunityListSummary => {
    const { id, title, description, kind, formId, wording, itemCount, interests, source } = entry;
    return {
      id, title, description, kind, formId, wording, itemCount, interests,
      official: true, author: null, source: source ?? null, publishedAt: SHIPPED_AT,
      savedByYou: here.personalCopy(id) !== null,
    };
  };

  function published(raw: RawCommunity): CommunityListSummary {
    const { id, title, description, kind, formId, wording, itemCount, interests, official, author, source, taken, tracker } = raw;
    return {
      id, title, description, kind, formId, wording, itemCount, interests, official, source,
      author: author && card(author),
      publishedAt: iso(raw.publishedAt),
      savedByYou: raw.saved || tracker !== null,
      ...(taken !== null && { takenCount: taken }),
      ...(tracker && { listId: here.idFor(tracker) }),
    };
  }

  async function one(id: string): Promise<RawCommunity> {
    await here.member();
    const [raw] = await ask.call<RawCommunity[]>('community_page', { p_id: id });
    if (!raw) throw notFound();
    return raw;
  }

  function shippedMatches({ interests = [], search = '' }: CommunityQuery, reported: ReadonlySet<string>): CommunityIndexEntry[] {
    const words = foldForSearch(search).split(/\s+/).filter(Boolean);
    return needs.community.filter((entry) => {
      if (reported.has(entry.id)) return false;
      if (interests.length > 0 && !entry.interests.some((id) => interests.includes(id))) return false;
      const text = foldForSearch([entry.title, entry.description, ...entry.interests.map((id) => interestNames.get(id) ?? '')].join(' '));
      return words.every((word) => text.includes(word));
    });
  }

  /** What members published, newest first, and then the lists that ship with the app. */
  async function browse(query: CommunityQuery): Promise<Page<CommunityListSummary>> {
    const me = await here.member();
    const limit = limitOf(query);
    const [, part = 'members', from = '0'] = /^(members|shipped):(\d{1,5})$/.exec(query.cursor ?? 'members:0') ?? [];
    if (query.cursor && !/^(members|shipped):\d{1,5}$/.test(query.cursor)) throw badCursor();
    let start = Number(from);
    let theirs: CommunityListSummary[] = [];
    if (part === 'members') {
      try {
        const rows = await ask.call<RawCommunity[]>('community_page', {
          p_query: query.search?.trim() || null,
          p_interests: query.interests?.length ? query.interests : null,
          p_author: query.authorId === 'me' ? me.id : (query.authorId ?? null),
          p_limit: limit, p_offset: start,
        });
        theirs = rows.map(published);
      } catch (error) {
        // The app's own lists need no connection. What members published is asked for again next time.
        const lost = error instanceof Refusal && error.error.kind === 'offline';
        if (!lost || query.authorId !== undefined || start > 0) throw error;
      }
      if (theirs.length === limit) return { items: theirs, nextCursor: `members:${start + limit}` };
      start = 0;
    }
    if (query.authorId !== undefined) return { items: theirs, nextCursor: null };
    const ours = shippedMatches(query, await hiddenIds().catch(() => new Set<string>()));
    const end = start + limit - theirs.length;
    return { items: [...theirs, ...ours.slice(start, end).map(shipped)], nextCursor: end < ours.length ? `shipped:${end}` : null };
  }

  const area: CommunityArea = {
    browse: (query = {}) => run(() => browse(query)),

    get: (id) =>
      run(async () => {
        await here.account();
        if (here.entry(id)) {
          const { entry, collection } = await here.readyMade(id);
          return { ...shipped(entry), itemCount: collection.items.length, collection };
        }
        const raw = await one(id);
        const { title, kind, formId, ranked, wording } = raw;
        const items: Item[] = (raw.items ?? []).map(itemOf);
        return { ...published(raw), itemCount: items.length, collection: { id, title, kind, formId, ranked, wording, items } };
      }),

    saveCopy: (id, formId) =>
      run(async () => {
        if (formId !== undefined && !isForm(formId)) throw invalid('formId', 'malformed');
        // The app's own can be started with, before the account is finished.
        await (here.entry(id) ? here.account() : here.member());
        if (here.entry(id)) {
          const had = here.personalCopy(id);
          if (had) return { listId: had.collection.id, added: false };
          const { collection } = await here.readyMade(id);
          here.checkRoom();
          const listId = lists.add({ ...collection, formId: formId ?? collection.formId });
          // It is on the device from here on, and goes to the database when it can.
          void here.sync.syncNow();
          return { listId, added: true };
        }
        const { tracker, added } = await here.whole(() =>
          ask.call<{ tracker: string; added: boolean }>('take_community_list', { p_collection: id, p_form_id: formId ?? null }));
        const listId = here.idFor(tracker);
        // Taken, but it has not come to this device: say so rather than open a page with nothing on it.
        if (!lists.get(listId)) throw offline();
        return { listId, added };
      }),

    publish: (listId, input) =>
      run(async () => {
        await here.member();
        const { collection, tracker } = here.own(listId);
        const rules = needs.filterRules;
        const title = need('title', validateListTitle(input.title ?? collection.title, rules));
        const description = need('description', validateDescription(input.description, rules));
        const interests = need('interests', validateInterests(input.interests));
        // The database takes what is on the list there. This says which part it would refuse, in the app's words.
        const items = allItems(collection, tracker).map((item) => publicItem(item, rules));
        if (items.length === 0) throw invalid('items', 'empty');
        publicWording(collection.wording, rules);
        checkSize({ collection: { items }, tracker: { customItems: [], entries: {} } });
        const id = await here.whole(async () => ask.call<string>('publish_list', {
          p_tracker: await here.tracker(listId), p_title: title, p_description: description, p_interests: interests,
        }, 'description'));
        return published(await one(id));
      }),

    unpublish: (id) =>
      run(async () => {
        await here.member();
        await ask.call('unpublish_list', { p_collection: id });
        return null;
      }),

    friendsDoing: (id) => run(() => friendsWith(here, id)),
  };

  return { area, one, forgetHidden: () => { hidden = null; } };
}

// --- Comments -------------------------------------------------------------------------------

interface RawComment {
  id: string;
  body: string;
  createdAt: string;
  mine: boolean;
  canRemove: boolean;
  author: RawCard | null;
}
type Place = { tracker_id: string; item_id: string } | { community_list_id: string } | { ready_made_id: string };

export function createComments(here: Here, moderation: ModerationArea): CommentsArea {
  const { ask, lists } = here;
  /** Other people's lists that were commented on, so that each is looked for once. */
  const theirs = new Map<string, string>();

  async function placeOf(target: CommentTarget): Promise<Place> {
    const me = await here.member();
    if (target.on === 'community-list') return here.entry(target.listId) ? { ready_made_id: target.listId } : { community_list_id: target.listId };
    const item_id = target.itemId;
    if ('groupId' in target) return { tracker_id: await here.tracker(target.listId), item_id };
    if (target.owner === 'me' || target.owner === me.id) {
      const own = lists.get(target.listId);
      if (!own) throw notFound();
      if (!isOpenToOthers(own.visibility)) throw notAllowed('not-shared');
      return { tracker_id: await here.tracker(target.listId), item_id };
    }
    const key = `${me.id} ${target.owner} ${target.listId}`;
    let tracker_id = theirs.get(key);
    if (!tracker_id) {
      const found = await ask.call<{ tracker: string }>('their_list', { p_user: target.owner, p_list: here.trackerOf(target.listId) ?? target.listId });
      tracker_id = found.tracker;
      theirs.set(key, tracker_id);
    }
    return { tracker_id, item_id };
  }

  return {
    list: (target, request) =>
      run(async () => {
        const place = await placeOf(target);
        const limit = limitOf(request);
        const rows = await ask.call<RawComment[]>('comments_on', {
          ...('tracker_id' in place ? { p_tracker: place.tracker_id, p_item: place.item_id }
            : 'ready_made_id' in place ? { p_ready_made: place.ready_made_id } : { p_community: place.community_list_id }),
          ...after(request?.cursor), p_limit: limit + 1,
        });
        const page = pageOf(rows, limit, (row) => row.createdAt, ({ id, body, createdAt, mine, canRemove, author }): Comment | null =>
          author && { id, body, createdAt: iso(createdAt), mine, canRemove, author: card(author) });
        return { ...page, items: page.items.filter((one) => one !== null) };
      }),

    add: (target, input) =>
      run(async (): Promise<Comment> => {
        const author = await here.myCard();
        const body = need('body', validateComment(input, here.needs.filterRules));
        const place = await placeOf(target);
        const send = () => ask.rows<{ id: string; created_at: string }>((from) =>
          from('comments').insert({ ...place, body }).select('id, created_at'), 'body');
        const rows = await send().catch(async (error: unknown) => {
          // A thing just put on the list may not have got there yet.
          const mightBeNew = error instanceof Refusal && error.error.kind === 'not-found' && 'tracker_id' in place && lists.get((target as { listId: string }).listId);
          if (!mightBeNew || !(await here.inStep())) throw error;
          return send();
        });
        const [made] = rows;
        if (!made) throw new Refusal({ kind: 'failed' });
        return { id: made.id, author, body, createdAt: iso(made.created_at), mine: true, canRemove: true };
      }),

    remove: (id) =>
      run(async () => {
        await here.member();
        const gone = await ask.rows((from) => from('comments').delete().eq('id', id).select('id'));
        if (gone.length === 0) throw notFound();
        return null;
      }),

    counts: (groupId, listId) =>
      run(async () => {
        await here.member();
        const list = lists.get(listId);
        if (list && list.groupId !== groupId) throw notFound();
        const rows = await ask.call<{ item_id: string; comments: number }[]>('group_list_comments', { p_tracker: await here.tracker(listId) });
        return Object.fromEntries(rows.map((row) => [row.item_id, row.comments]));
      }),

    report: (id, reason, details) => moderation.report({ type: 'comment', id }, reason, details),
  };
}

// --- Activity ---------------------------------------------------------------------------------

interface RawActivity {
  id: string;
  person: RawCard;
  at: string;
  kind: 'ticked' | 'completed' | 'published' | 'earned';
  badgeId?: string;
  list?: Names & { title: string; wording?: Wording };
  item?: { id: string; title: string };
  sentiment?: Sentiment;
}

export function createActivity(here: Here): ActivityArea {
  const { ask } = here;

  /** Null for something the app has no words for. */
  function activityOf({ id, person: raw, at: when, kind, badgeId, list, item, sentiment }: RawActivity): Activity | null {
    const base = { id, person: card(raw), at: iso(when) };
    if (kind === 'earned') return badgeId && isPublicBadge(badgeId) ? { ...base, kind: 'badge', badgeId } : null;
    if (!list) return null;
    if (kind === 'published') return { ...base, kind, list: { id: list.community ?? '', title: list.title } };
    if (!list.wording) return null;
    const about = { id: here.idOf(list), title: list.title, wording: list.wording };
    if (kind === 'completed') return { ...base, kind, list: about };
    return item ? { ...base, kind, list: about, item, ...(sentiment && { sentiment }) } : null;
  }

  return {
    friendsFeed: (request) =>
      run(async () => {
        await here.member();
        const limit = limitOf(request);
        const rows = await ask.call<RawActivity[]>('friends_activity', { ...after(request?.cursor), p_limit: limit + 1 });
        const page = pageOf(rows, limit, (row) => row.at, activityOf);
        return { ...page, items: page.items.filter((one) => one !== null) };
      }),

    mine: (request) =>
      run(async () => {
        const person = await here.myCard();
        const feed = ownActivity(person, here.lists.all());
        const [mine, badges] = await Promise.all([
          ask.call<RawCommunity[]>('community_page', { p_author: person.id, p_limit: PAGE_SIZE.max }),
          ask.rows<{ ref: string; created_at: string }>((from) => from('reward_events').select('ref, created_at').eq('kind', 'badge')),
        ]);
        for (const { id, title, publishedAt } of mine) {
          feed.push({ id: `${person.id}#${id}`, person, at: iso(publishedAt), kind: 'published', list: { id, title } });
        }
        for (const { ref, created_at } of badges) {
          if (isPublicBadge(ref)) feed.push({ id: `${person.id}#${ref}`, person, at: iso(created_at), kind: 'badge', badgeId: ref });
        }
        const page = paginate(feed, (one) => ({ value: Date.parse(one.at), id: one.id }), request);
        if (!page) throw badCursor();
        return page;
      }),

    recordBadge: (badgeId) =>
      run(async () => {
        await here.member();
        const ref = need('badgeId', validatePlainId(badgeId));
        if (!isPublicBadge(ref)) return null;
        try {
          await ask.rows((from) => from('reward_events').insert({ kind: 'badge', ref, points: 0 }));
        } catch (error) {
          // Noted already.
          if (!(error instanceof AlreadyThere)) throw error;
        }
        return null;
      }),
  };
}
