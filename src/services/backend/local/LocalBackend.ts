/**
 * The whole `Backend` on one device, with invented people in it. For building
 * and trying the app until there is a real service.
 */
import { DEFAULT_FILTER_RULES } from '@/core';

import type { Backend, Result } from '../types';
import { createAuth, type DemoInbox } from './auth';
import { communityIndex } from './community';
import { createActivity, createComments, createCommunity } from './contentAreas';
import { Engine, type LocalOptions } from './engine';
import { createGroups, createSharing } from './groupAreas';
import { createGroupLists } from './groupLists';
import { storeLists } from './lists';
import { ownRewards, resetOtherStores, stopReminders } from './otherStores';
import { createFriends, createInterests, createModeration, createProfiles } from './peopleAreas';
import { deviceCrypto, deviceStorage, sessionSlot } from './ports';
import { demoLeft, putAwayDemo } from './putAway';
import { World } from './world';

export class LocalBackend implements Backend {
  readonly auth: Backend['auth'];
  readonly profiles: Backend['profiles'];
  readonly friends: Backend['friends'];
  readonly groups: Backend['groups'];
  readonly groupLists: Backend['groupLists'];
  readonly sharing: Backend['sharing'];
  readonly community: Backend['community'];
  readonly comments: Backend['comments'];
  readonly activity: Backend['activity'];
  readonly moderation: Backend['moderation'];
  readonly interests: Backend['interests'];
  readonly subscribe: Backend['subscribe'];

  /**
   * The latest sign-in code, to show in a strip labelled "Demo inbox"; null
   * when there is none. Only here, never on `Backend`: a real service must not
   * be able to do this. Gone after a reload, when a new code must be asked for.
   */
  readonly demoInbox: () => DemoInbox | null;
  /** For when there is a server: see `putAway.ts`. */
  readonly putAwayDemo: () => Promise<Result<null>>;
  readonly demoLeft: () => Promise<boolean>;

  constructor(options: Partial<LocalOptions> = {}) {
    const storage = options.storage ?? deviceStorage;
    const engine = new Engine({
      storage,
      session: sessionSlot(storage),
      crypto: deviceCrypto,
      lists: storeLists,
      community: communityIndex,
      now: Date.now,
      latencyMs: 180,
      isOffline: () => false,
      filterRules: DEFAULT_FILTER_RULES,
      rewards: ownRewards,
      resetOtherStores,
      stopReminders,
      company: true,
      ...options,
    });
    const world = new World(engine);
    const auth = createAuth(engine, world);
    const comments = createComments(engine, world);
    const groupLists = createGroupLists(engine, world);

    this.auth = auth.area;
    this.putAwayDemo = () => engine.run(() => putAwayDemo(engine));
    this.demoLeft = async () => {
      const left = await engine.run(() => demoLeft(engine));
      return left.ok && left.value;
    };
    this.demoInbox = auth.demoInbox;
    this.profiles = createProfiles(engine, world, auth.onProfileChanged);
    this.friends = createFriends(engine, world);
    this.groups = createGroups(engine, world);
    this.groupLists = groupLists.area;
    this.sharing = createSharing(engine, world, groupLists.add);
    this.moderation = createModeration(engine, world, comments.authorOf);
    this.comments = comments.area(this.moderation);
    this.community = createCommunity(engine, world);
    this.activity = createActivity(engine, world);
    this.interests = createInterests(engine);
    this.subscribe = (listener) => engine.subscribe(listener);
  }
}
