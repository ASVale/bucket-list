/** Community lists, comments and activity. */
import {
  allItems,
  canSeeActivity,
  canSeeComment,
  changesDirection,
  checkText,
  cleanLine,
  foldForSearch,
  hasLink,
  INTERESTS,
  LIMITS,
  paginate,
  publicDetails,
  RECIPE_LIMITS,
  validateComment,
  validateDescription,
  validateInterests,
  validateListTitle,
  validatePlainId,
  type Collection,
  type FormId,
  type Item,
  type Page,
  type PageRequest,
  type TextFilterRules,
  type Wording,
} from '@/core';

import type {
  Activity,
  ActivityArea,
  Comment,
  CommentsArea,
  CommentTarget,
  CommunityArea,
  CommunityListSummary,
  Field,
  ModerationArea,
} from '../types';
import { commentTargetKey } from '../targets';
import { isPublicBadge } from './badges';
import { onCommented } from './behaviour';
import type { CommunityIndexEntry } from './community';
import { demoCommentAuthor, demoCommentsOn } from './demoComments';
import { invalid, need, notAllowed, notFound, type Engine } from './engine';
import { friendsWithList } from './groupAreas';
import { fraction } from './hash';
import type { Account, StoredComment } from './state';
import type { World } from './world';

const DAY = 86_400_000;
/** How far back the friends' feed goes. */
const FEED_DAYS = 90;

function page<T>(
  rows: readonly T[],
  keyOf: (row: T) => { value: number; id: string },
  request?: PageRequest,
): Page<T> {
  const result = paginate(rows, keyOf, request);
  if (!result) throw invalid('cursor', 'malformed');
  return result;
}

// --- Comments ---------------------------------------------------------------------

export function createComments(engine: Engine, world: World) {
  /** Everything said on a target, whoever may see it. */
  function on(me: Account, key: string): StoredComment[] {
    const demo = demoCommentsOn(key).map(({ id, authorId, body, daysAgo }) => ({
      id,
      authorId,
      body,
      at: new Date(engine.data.demoEpoch - daysAgo * DAY).toISOString(),
      about: '',
      target: undefined as unknown as CommentTarget,
    }));
    return [...demo, ...me.comments.filter((one) => commentTargetKey(one.target, me.id) === key)];
  }

  /** Mine, or on a list I published: the visitors' book of my own list is mine to tidy. */
  const canRemove = (me: Account, { authorId, target }: Pick<StoredComment, 'authorId' | 'target'>) =>
    authorId === me.id ||
    (target?.on === 'community-list' && me.published.some((list) => list.id === target.listId));

  function visible(me: Account, key: string): Comment[] {
    return on(me, key).flatMap((comment) => {
      const author = world.card(me, comment.authorId);
      const shown =
        author &&
        canSeeComment(world.viewerOf(me, comment.authorId), true) &&
        !me.hidden.includes(comment.id);
      if (!shown) return [];
      return [{
        id: comment.id, author, body: comment.body, createdAt: comment.at,
        mine: comment.authorId === me.id, canRemove: canRemove(me, comment),
      }];
    });
  }

  /** Refuse unless the target exists and I may see it. Returns its name. */
  async function open(target: CommentTarget): Promise<{ me: Account; about: string }> {
    if (target.on === 'community-list') {
      const me = await engine.anyone();
      return { me, about: world.communityTitle(me, target.listId) };
    }

    const me = await engine.member();
    let collection: Collection | null;
    if ('groupId' in target) {
      const group = world.group(me, target.groupId);
      world.syncGroup(me, group);
      collection = await world.resolve(target.listId, world.groupList(group, target.listId));
    } else if (target.owner === 'me' || target.owner === me.id) {
      const own = engine.options.lists.get(target.listId);
      if (!own) throw notFound();
      if (own.visibility === 'private') throw notAllowed('not-shared');
      collection = { ...own.collection, items: allItems(own.collection, own.tracker) };
    } else {
      world.visibleList(me, target.owner, target.listId);
      collection = await world.original(target.listId);
    }
    const item = collection?.items.find((one) => one.id === target.itemId);
    if (!collection || !item) throw notFound();
    return { me, about: `${item.title} (${collection.title})` };
  }

  const area = (moderation: ModerationArea): CommentsArea => ({
    list: (target, request) =>
      engine.run(async () => {
        const { me } = await open(target);
        return page(
          visible(me, commentTargetKey(target, me.id)),
          (comment) => ({ value: Date.parse(comment.createdAt), id: comment.id }),
          request,
        );
      }),

    add: (target, input) =>
      engine.run(async (): Promise<Comment> => {
        const me = await engine.member();
        const { about } = await open(target);
        const body = need('body', validateComment(input, engine.options.filterRules));
        engine.limit('comment', me.id);
        const comment: StoredComment = {
          id: engine.id('comment'),
          target: { ...target },
          about,
          authorId: me.id,
          body,
          at: engine.iso(),
        };
        me.comments.push(comment);
        onCommented(me, comment.target, about, engine.now());
        engine.touch();
        return { id: comment.id, author: world.myCard(me), body, createdAt: comment.at, mine: true, canRemove: true };
      }),

    remove: (id) =>
      engine.run(async () => {
        const me = await engine.member();
        const comment = me.comments.find((one) => one.id === id);
        if (!comment || !canRemove(me, comment)) throw notFound();
        me.comments = me.comments.filter((one) => one.id !== id);
        engine.touch();
        return null;
      }),

    report: (id, reason, details) => moderation.report({ type: 'comment', id }, reason, details),
  });

  return {
    area,
    authorOf: (me: Account, id: string): string | null => {
      const stored = me.comments.find((one) => one.id === id);
      return stored ? stored.authorId : demoCommentAuthor(id);
    },
  };
}

// --- Community lists ----------------------------------------------------------------

/** The type makes sure that none is missing. */
const FORMS: Record<FormId, true> = {
  'cinema-tickets': true, 'chalkboard-menu': true, 'departure-board': true, 'sticker-album': true, 'beer-mats': true,
  'water-vials': true, 'fridge-pad': true, 'date-due-slip': true, 'shadow-board': true, plain: true,
  'tape-shelf': true, 'end-credits': true, 'the-hob': true, 'world-map': true, 'scarf-rail': true, 'fell-skyline': true,
  'water-map': true, 'bedside-books': true, 'table-map': true, 'contour-map': true, 'parcel-pile': true,
};

export function createCommunity(engine: Engine, world: World): CommunityArea {
  const { lists } = engine.options;

  function publishedAt(entry: CommunityIndexEntry): number {
    const ago = (entry as { publishedAgoMs?: number }).publishedAgoMs;
    return engine.data.demoEpoch - (ago ?? (20 + fraction(`${entry.id}#published`) * 200) * DAY);
  }

  function summaryOf(me: Account, entry: CommunityIndexEntry): CommunityListSummary {
    const { id, title, description, kind, formId, wording, itemCount, interests, source } = entry;
    return {
      id, title, description, kind, formId, wording, itemCount, interests,
      official: entry.authorId === undefined,
      author: entry.authorId === undefined ? null : world.card(me, entry.authorId),
      source: source ?? null,
      publishedAt: new Date(publishedAt(entry)).toISOString(),
      savedByYou: lists.get(entry.id) !== null,
    };
  }

  function mineAsSummary(me: Account, list: Account['published'][number]): CommunityListSummary {
    const { id, title, kind, formId, wording, items } = list.collection;
    return {
      id, title, kind, formId, wording,
      description: list.description,
      itemCount: items.length,
      interests: list.interests,
      official: false,
      author: world.myCard(me),
      source: null,
      publishedAt: list.publishedAt,
      savedByYou: true,
      // On one device nobody else can have taken it.
      takenCount: 0,
      listId: list.listId,
    };
  }

  /** Everything I may see: not what I reported, nor lists by people I blocked. */
  function visible(me: Account): CommunityListSummary[] {
    const others = engine.options.community
      .filter((entry) => world.seesEntry(me, entry))
      .map((entry) => summaryOf(me, entry));
    return [...me.published.map((list) => mineAsSummary(me, list)), ...others];
  }

  function find(me: Account, id: string): CommunityListSummary {
    const list = visible(me).find((one) => one.id === id);
    if (!list) throw notFound();
    return list;
  }

  const interestNames = new Map(INTERESTS.map(({ id, name }) => [id, name]));

  return {
    browse: (query = {}) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const words = foldForSearch(query.search ?? '').split(/\s+/).filter(Boolean);
        const authorId = query.authorId === 'me' ? me.id : query.authorId;
        const matches = visible(me).filter((list) => {
          if (query.interests?.length && !list.interests.some((id) => query.interests!.includes(id))) return false;
          if (authorId !== undefined && list.author?.id !== authorId) return false;
          const names = list.interests.map((id) => interestNames.get(id) ?? '');
          const text = foldForSearch([list.title, list.description, ...names].join(' '));
          return words.every((word) => text.includes(word));
        });
        return page(
          matches,
          (list) => ({
            value: Date.parse(list.publishedAt),
            id: list.id,
          }),
          query,
        );
      }),

    get: (id) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const summary = find(me, id);
        const collection =
          me.published.find((list) => list.id === id)?.collection ?? (await world.original(id));
        if (!collection) throw notFound();
        const { sharedWith: _private, ...shared } = collection;
        return {
          ...summary,
          itemCount: collection.items.length,
          collection: { ...shared, title: summary.title },
        };
      }),

    saveCopy: (id, formId) =>
      engine.run(async () => {
        if (formId !== undefined && !Object.hasOwn(FORMS, formId)) throw invalid('formId', 'malformed');
        const me = await engine.anyone();
        const summary = find(me, id);
        const mine = me.published.find((list) => list.id === id);
        if (mine) return { listId: mine.listId, added: false };
        const added = lists.get(id) === null;
        if (added) {
          const collection = await world.original(id);
          if (!collection) throw notFound();
          const { sharedWith: _private, ...shared } = collection;
          lists.add({ ...shared, title: summary.title, formId: formId ?? shared.formId });
        }
        me.saved[id] ??= engine.iso();
        engine.touch();
        return { listId: id, added };
      }),

    publish: (listId, input) =>
      engine.run(async () => {
        const me = await engine.member();
        const own = lists.get(listId);
        if (!own) throw notFound();
        if (own.visibility === 'group') throw notAllowed('group-list');
        const rules = engine.options.filterRules;
        const title = need('title', validateListTitle(input.title ?? own.collection.title, rules));
        const description = need('description', validateDescription(input.description, rules));
        const interests = need('interests', validateInterests(input.interests));
        const items = allItems(own.collection, own.tracker).map((item) => publicItem(item, rules));
        if (items.length === 0) throw invalid('items', 'empty');
        const wording = publicWording(own.collection.wording, rules);
        engine.limit('publish', me.id);

        const before = me.published.find((list) => list.listId === listId);
        const id = before?.id ?? engine.id('mine');
        const { kind, formId, ranked } = own.collection;
        const list = {
          id,
          listId,
          description,
          interests,
          publishedAt: before?.publishedAt ?? engine.iso(),
          collection: { id, title, kind, formId, ranked, wording, items },
        };
        me.published = [...me.published.filter((one) => one.id !== id), list];
        engine.touch();
        return mineAsSummary(me, list);
      }),

    unpublish: (id) =>
      engine.run(async () => {
        const me = await engine.member();
        if (!me.published.some((list) => list.id === id)) throw notFound();
        me.published = me.published.filter((list) => list.id !== id);
        engine.touch();
        return null;
      }),

    friendsDoing: (id) =>
      engine.run(async () => {
        const me = await engine.anyone();
        find(me, id);
        return friendsWithList(world, me, id);
      }),
  };
}

/** The most that goes out in each part of an item, as in the database. */
const SMALL_PRINT = {
  subtitle: 160, group: 80, tag: 40, tags: 20, fact: 120, factName: 40, facts: 20, word: 40,
} as const;

/** Text nobody expects to follow a link from: cleaned and cut, and refused if it has one. */
function smallPrint(field: Field, text: string, max: number, rules: TextFilterRules): string {
  if (changesDirection(text)) throw invalid(field, 'bad-characters');
  const line = cleanLine(text, max);
  if (hasLink(line)) throw invalid(field, 'too-many-links');
  const verdict = checkText(line, rules);
  if (!verdict.ok) throw invalid(field, verdict.rule);
  return line;
}

function publicWording(wording: Wording, rules: TextFilterRules): Wording {
  const word = (text: string) => {
    const line = smallPrint('wording', text, SMALL_PRINT.word, rules);
    if (!line) throw invalid('wording', 'empty');
    return line;
  };
  return { done: word(wording.done), todo: word(wording.todo), noun: word(wording.noun) };
}

/** Field by field, so that nothing added to `Item` later is published by accident. */
function publicItem(item: Item, rules: TextFilterRules): Item {
  const small = (text: string, max: number) => smallPrint('items', text, max, rules);
  if (changesDirection(item.title)) throw invalid('items', 'bad-characters');
  const title = cleanLine(item.title, LIMITS.itemTitle);
  if (!title) throw invalid('items', 'empty');
  const verdict = checkText(title, rules);
  if (!verdict.ok) throw invalid('items', verdict.rule);

  const out: Item = { id: item.id, title };
  const subtitle = small(item.subtitle ?? '', SMALL_PRINT.subtitle);
  const group = small(item.group ?? '', SMALL_PRINT.group);
  const tags = (item.tags ?? []).slice(0, SMALL_PRINT.tags).map((tag) => small(tag, SMALL_PRINT.tag)).filter(Boolean);
  const facts = Object.entries(item.facts ?? {})
    // Google's name for a place is no use cut short.
    .filter(([name, fact]) => name !== 'placeId' || String(fact).length <= SMALL_PRINT.fact)
    .slice(0, SMALL_PRINT.facts)
    .map(([name, fact]) => [
      small(name, SMALL_PRINT.factName),
      typeof fact === 'string' ? small(fact, SMALL_PRINT.fact) : fact,
    ] as const)
    .filter(([name, fact]) => name !== '' && (typeof fact === 'string' || Number.isFinite(fact)));
  if (subtitle) out.subtitle = subtitle;
  if (group) out.group = group;
  if (tags.length > 0) out.tags = tags;
  if (facts.length > 0) out.facts = Object.fromEntries(facts);
  const details = publicDetails(item.details);
  if (details) {
    out.details = {
      ...details,
      ingredients: details.ingredients.map(({ quantity, name }) => ({
        ...(quantity && { quantity: small(quantity, RECIPE_LIMITS.quantity) }),
        name: small(name, RECIPE_LIMITS.ingredient),
      })),
      method: details.method.map((step) => small(step, RECIPE_LIMITS.step)),
    };
  }
  const { lat = NaN, lng = NaN } = item;
  if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) Object.assign(out, { lat, lng });
  return out;
}

// --- Activity -------------------------------------------------------------------------

const newestFirst = (one: Activity) => ({ value: Date.parse(one.at), id: one.id });

export function createActivity(engine: Engine, world: World): ActivityArea {
  async function friendsActivity(me: Account): Promise<Activity[]> {
    const since = engine.now() - FEED_DAYS * DAY;
    const feed: Activity[] = [];
    for (const friend of world.friendsOf(me)) {
      const person = world.card(me, friend.id)!;
      const viewer = world.viewerOf(me, friend.id);

      // Only the starter lists: their items are at hand. Loading every
      // community list a friend follows, to open the feed, would be slow.
      for (const listId of Object.keys(friend.lists)) {
        const list = world.listsOf(friend).find((one) => one.listId === listId)!;
        if (!canSeeActivity(viewer, friend, list.visibility)) continue;
        const collection = await world.original(listId);
        if (!collection) continue;
        const about = { id: listId, title: collection.title, wording: collection.wording };
        // "Films with Rachel" is the user's name for it, not a friend's.
        if (collection.sharedWith) about.title = list.title;
        const progress = world.progress(friend.id, list, collection.items);
        for (const item of collection.items) {
          const { doneAt: at, sentiment } = progress[item.id] ?? {};
          if (!at) continue;
          feed.push({
            id: `${friend.id}:${listId}:${item.id}`,
            person, at, kind: 'ticked', list: about, item: { id: item.id, title: item.title },
            ...(sentiment ? { sentiment } : {}),
          });
        }
        const dates = Object.values(progress).map((entry) => entry.doneAt).sort();
        if (dates.length > 0 && dates.length === collection.items.length) {
          feed.push({
            // Sorts just before the tick that finished it, which has the same time.
            id: `${friend.id}:${listId}`,
            person, at: dates[dates.length - 1]!, kind: 'completed', list: about,
          });
        }
      }

      if (!canSeeActivity(viewer, friend)) continue;
      if (friend.badgeId && isPublicBadge(friend.badgeId)) {
        feed.push({
          id: `${friend.id}#badge`, person, at: world.badgeAt(friend, friend.badgeId), kind: 'badge', badgeId: friend.badgeId,
        });
      }
      for (const entry of engine.options.community) {
        if (entry.authorId !== friend.id || me.hidden.includes(entry.id)) continue;
        const ago = (entry as { publishedAgoMs?: number }).publishedAgoMs ?? 0;
        feed.push({
          id: `${friend.id}#${entry.id}`, person, at: new Date(engine.data.demoEpoch - ago).toISOString(),
          kind: 'published', list: { id: entry.id, title: entry.title },
        });
      }
    }

    // What friends ticked on lists shared in a group.
    for (const group of me.groups) {
      if (!group.members.some((member) => member.userId === me.id)) continue;
      world.syncGroup(me, group);
      for (const shared of group.lists) {
        const collection = await world.resolve(shared.listId, shared);
        if (!collection) continue;
        for (const [itemId, tick] of Object.entries(shared.ticks)) {
          const friend = world.friendsOf(me).find((one) => one.id === tick.by);
          const item = collection.items.find((one) => one.id === itemId);
          if (!friend || !item) continue;
          const viewer = { ...world.viewerOf(me, friend.id), inGroup: true };
          if (!canSeeActivity(viewer, friend, 'group')) continue;
          feed.push({
            id: `${group.id}:${shared.listId}:${itemId}`,
            person: world.card(me, friend.id)!,
            at: tick.at,
            kind: 'ticked',
            list: { id: shared.listId, title: collection.title, wording: collection.wording },
            item: { id: itemId, title: item.title },
          });
        }
      }
    }
    return feed.filter((one) => Date.parse(one.at) >= since);
  }

  function myActivity(me: Account): Activity[] {
    const person = world.myCard(me);
    const feed: Activity[] = [];
    // Only what I did: not the examples, nor what somebody else ticked.
    for (const { collection, mine: tracker, groupId } of engine.options.lists.all()) {
      const list = { id: collection.id, title: collection.title, wording: collection.wording };
      const shared = me.groups
        .find((group) => group.id === groupId)
        ?.lists.find((one) => one.listId === collection.id);
      const items = allItems(collection, tracker);
      const dates: string[] = [];
      for (const item of items) {
        const entry = tracker.entries[item.id];
        if (entry?.status !== 'done' || !entry.doneAt) continue;
        dates.push(entry.doneAt);
        const by = shared?.ticks[item.id]?.by;
        if (by !== undefined && by !== me.id) continue;
        feed.push({
          id: `${me.id}:${collection.id}:${item.id}`,
          person, at: entry.doneAt, kind: 'ticked', list, item: { id: item.id, title: item.title },
          ...(entry.sentiment ? { sentiment: entry.sentiment } : {}),
        });
      }
      if (items.length > 0 && dates.length === items.length) {
        const at = dates.sort((a, b) => Date.parse(a) - Date.parse(b))[dates.length - 1]!;
        feed.push({ id: `${me.id}:${collection.id}`, person, at, kind: 'completed', list });
      }
    }
    for (const list of me.published) {
      feed.push({
        id: `${me.id}#${list.id}`, person, at: list.publishedAt, kind: 'published',
        list: { id: list.id, title: list.collection.title },
      });
    }
    for (const { badgeId, at } of me.badges) {
      if (!isPublicBadge(badgeId)) continue;
      feed.push({ id: `${me.id}#${badgeId}`, person, at, kind: 'badge', badgeId });
    }
    return feed;
  }

  return {
    friendsFeed: (request) =>
      engine.run(async () => page(await friendsActivity(await engine.member()), newestFirst, request)),

    mine: (request) => engine.run(async () => page(myActivity(await engine.anyone()), newestFirst, request)),

    recordBadge: (badgeId) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const id = need('badgeId', validatePlainId(badgeId));
        if (isPublicBadge(id) && !me.badges.some((badge) => badge.badgeId === id)) {
          me.badges.push({ badgeId: id, at: engine.iso() });
          engine.touch();
        }
        return null;
      }),
  };
}
