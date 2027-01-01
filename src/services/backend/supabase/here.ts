/** Who is using the app, their lists, and by what names a list is known. */
import { CAPS, DEFAULT_PRIVACY, type Collection, type CollectionId, type TextFilterRules } from '@/core';

import type { CommunityIndexEntry } from '../local/community';
import type { ListSource, OwnList } from '../local/lists';
import type { OwnRewards } from '../local/otherStores';
import { notAllowed, notFound, Refusal } from '../local/refusal';
import type { AuthArea, MyProfile, PersonCard, ProfileUpdate, UserId } from '../types';
import { Ask, offline, within } from './ask';
import type { ListSync } from './contract';
import type { KeptDraft } from './draft';
import { iso, type Names } from './shapes';

export interface HereNeeds {
  ask: Ask;
  auth: Pick<AuthArea, 'currentSession'>;
  sync: ListSync;
  lists: ListSource;
  /** The ready-made lists that come with the app. */
  community: readonly CommunityIndexEntry[];
  draft: KeptDraft;
  filterRules: TextFilterRules;
  rewards: () => OwnRewards;
  /** What was sent to somebody signing up, while they do. */
  invitation: () => Promise<string | null>;
  now: () => number;
  /** How long somebody waits for their lists to be sent and fetched. */
  limitMs: number;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isUuid = (id: string): boolean => UUID.test(id);

export class Here {
  readonly ask: Ask;
  readonly lists: ListSource;
  readonly sync: ListSync;
  /** Mine as last fetched. Only for whoever is signed in. */
  private known: MyProfile | null = null;

  constructor(readonly needs: HereNeeds) {
    ({ ask: this.ask, lists: this.lists, sync: this.sync } = needs);
  }

  // --- Who ----------------------------------------------------------------------------

  /** The account that is signed in, finished or not. */
  async account(): Promise<{ id: UserId; since: string }> {
    await Promise.all([this.lists.ready(), this.needs.draft.ready()]);
    const session = await this.needs.auth.currentSession();
    if (!session.ok) throw new Refusal(session.error);
    if (session.value?.kind !== 'account') throw new Refusal({ kind: 'not-signed-in' });
    return { id: session.value.userId, since: session.value.startedAt };
  }

  /** My profile, asked for now; null until the account is finished. */
  async finished(): Promise<MyProfile | null> {
    const row = await this.ask.call<MyProfile | null>('my_profile');
    this.known = row && { ...row, createdAt: iso(row.createdAt), ageConfirmedAt: row.ageConfirmedAt && iso(row.ageConfirmedAt) };
    return this.known;
  }

  /** The same, or the answers so far. */
  async profile(): Promise<MyProfile> {
    const { id, since } = await this.account();
    return (await this.finished()) ?? unfinished(id, since, this.needs.draft.get(id));
  }

  /** Somebody with a finished account: needed for anything between people. */
  async member(): Promise<MyProfile & { username: string }> {
    const { id } = await this.account();
    const profile = this.known?.id === id ? this.known : await this.finished();
    if (!profile?.username) throw notAllowed('finish-sign-up');
    return profile as MyProfile & { username: string };
  }

  async myCard(): Promise<PersonCard> {
    const { id, username, displayName, avatarId, titleId } = await this.member();
    return { id, username, displayName, avatarId, titleId };
  }

  forget(): void {
    this.known = null;
  }

  // --- Lists ----------------------------------------------------------------------------

  /**
   * Send and fetch the lists now. False when that did not work, or takes too long for
   * somebody who is waiting: a first round may be many requests. It carries on by itself.
   */
  async inStep(): Promise<boolean> {
    return (await within(this.needs.limitMs, this.sync.syncNow())) ?? false;
  }

  /** What a list in the database is called on this device. */
  idFor(tracker: string): CollectionId {
    return this.sync.listIdOf(tracker) ?? tracker;
  }

  /** Somebody else's list: by mine if I have it, so that the two can be compared, or else by where it came from. */
  idOf({ mine, readyMade, community, origin }: Names): CollectionId {
    if (mine) return this.idFor(mine);
    return readyMade ?? community ?? origin ?? '';
  }

  /** The list in the database, if it has got there. */
  trackerOf(listId: CollectionId): string | null {
    return this.sync.trackerIdOf(listId) ?? (isUuid(listId) ? listId : null);
  }

  /** The same, sending it now if it has not. */
  async tracker(listId: CollectionId): Promise<string> {
    const known = this.trackerOf(listId);
    if (known) return known;
    if (!this.lists.get(listId)) throw notFound();
    const sent = await this.inStep();
    const now = this.trackerOf(listId);
    if (now) return now;
    if (sent) throw new Refusal({ kind: 'failed' });
    throw offline();
  }

  /** One of my own, and not a group's. */
  own(listId: CollectionId): OwnList {
    const own = this.lists.get(listId);
    if (!own) throw notFound();
    if (own.visibility === 'group') throw notAllowed('group-list');
    return own;
  }

  /** My own list made from this one, if I have one. */
  personalCopy(originId: CollectionId): OwnList | null {
    return this.lists.all().find((own) => own.originId === originId && own.visibility !== 'group') ?? null;
  }

  entry(id: string): CommunityIndexEntry | null {
    return this.needs.community.find((one) => one.id === id) ?? null;
  }

  async readyMade(id: string): Promise<{ entry: CommunityIndexEntry; collection: Collection }> {
    const entry = this.entry(id);
    if (!entry) throw notFound();
    const { sharedWith: _private, ...collection } = await entry.load();
    return { entry, collection: { ...collection, id: entry.id, title: entry.title } };
  }

  checkRoom(): void {
    if (this.lists.all().filter((own) => own.visibility !== 'group').length >= CAPS.lists_each) throw notAllowed('too-many-lists');
  }

  /**
   * A change the database makes to whole lists. What is waiting on this device goes first,
   * so that nothing overtakes it, and without that the change is not made. Then what it
   * did is fetched: should that fail, the next time will.
   */
  async whole<T>(change: () => Promise<T>): Promise<T> {
    if (!(await this.inStep())) throw offline();
    const done = await change();
    await this.inStep();
    return done;
  }
}

function unfinished(id: UserId, createdAt: string, draft: ProfileUpdate): MyProfile {
  return {
    id, createdAt,
    username: null, displayName: '', avatarId: null, titleId: null, bio: '', interests: [],
    ...DEFAULT_PRIVACY, ageConfirmedAt: null, privacyVersion: null,
    ...draft,
  };
}
