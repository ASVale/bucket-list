/**
 * What signing in needs of this device: whose lists are on it, and a copy of the profile
 * for when there is no connection. The lists stay here when somebody signs out, if they say
 * so, and must never end up in the account of whoever signs in next.
 */
import { Linking, Platform } from 'react-native';

import { refreshRewards } from '@/state/rewards';
import { useStore } from '@/state/store';

import { storeLists } from '../local/lists';
import { ownRewards, resetOtherStores, stopReminders } from '../local/otherStores';
import { exportList, runEraseHooks, storedOnDevice } from '../local/personalData';
import { deviceStorage, type KeyValueStorage } from '../local/ports';
import type { DataExport, ExportedList, MyProfile, UserId } from '../types';

const OWNER_KEY = 'bucket-list/whose-lists';
const PROFILE_KEY = 'bucket-list/my-profile';

interface Owner {
  userId: UserId;
  /** Null while they are signed in: all of them, whatever they add. After that, the ones they left. */
  lists: string[] | null;
  /** Everything had reached their account when they left. */
  saved: boolean;
}

export interface Device {
  /** From now on what is on this device is this person's. */
  claim(userId: UserId): Promise<void>;
  /** They have gone, and what is here now is what they left. Lists made from now on are not theirs. */
  leave(userId: UserId, saved: boolean): Promise<void>;
  /** Nobody is signed in: if the last person never said goodbye, what is here now is what they left. */
  settleAbsence(): Promise<void>;
  /** Lists here that belong to somebody other than this person, or than anybody signing in when null. */
  others(userId: UserId | null): Promise<{ lists: number; saved: boolean } | null>;
  /** Take those off. What a guest has made since stays. */
  takeOffOthers(): Promise<void>;
  keepProfile(profile: MyProfile | null): Promise<void>;
  profile(userId: UserId): Promise<MyProfile | null>;
  stopReminders(): Promise<void>;
  /** For the copy of everything: the lists, what has been earned, and whatever else is stored. */
  exported(): Promise<Pick<DataExport, 'rewards' | 'otherStoredData'> & { lists: ExportedList[] }>;
  /** Go to another site, in this window; on a phone, in the browser. */
  leaveFor(address: string): Promise<void>;
}

async function read<T>(storage: KeyValueStorage, key: string): Promise<T | null> {
  try {
    return JSON.parse((await storage.getItem(key)) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export function createDevice(storage: KeyValueStorage = deviceStorage): Device {
  const owner = () => read<Owner>(storage, OWNER_KEY);
  const write = (next: Owner) => storage.setItem(OWNER_KEY, JSON.stringify(next));
  const idsHere = async () => {
    await storeLists.ready();
    return Object.keys(useStore.getState().lists);
  };
  const leftHere = async ({ lists }: Owner) => {
    const here = await idsHere();
    return lists ? here.filter((id) => lists.includes(id)) : here;
  };
  const leave = async (userId: UserId, saved: boolean) => write({ userId, lists: await idsHere(), saved });

  return {
    claim: (userId) => write({ userId, lists: null, saved: false }),
    leave,
    settleAbsence: async () => {
      const last = await owner();
      if (last && !last.lists) await leave(last.userId, false);
    },
    others: async (userId) => {
      const last = await owner();
      if (!last || last.userId === userId) return null;
      const { length } = await leftHere(last);
      return length > 0 ? { lists: length, saved: last.saved } : null;
    },
    takeOffOthers: async () => {
      const last = await owner();
      if (!last) return;
      const theirs = await leftHere(last);
      const since = (await idsHere()).length - theirs.length;
      await storage.removeItem(PROFILE_KEY);
      // Pictures painted from the lists, and anything else in memory that would be written back.
      await runEraseHooks();
      if (since === 0) {
        await storeLists.erase();
        await resetOtherStores();
      } else {
        for (const id of theirs) useStore.getState().deleteList(id);
        refreshRewards();
      }
      await storage.removeItem(OWNER_KEY);
    },
    keepProfile: (profile) =>
      profile ? storage.setItem(PROFILE_KEY, JSON.stringify(profile)) : storage.removeItem(PROFILE_KEY),
    profile: async (userId) => {
      const kept = await read<MyProfile>(storage, PROFILE_KEY);
      return kept?.id === userId && kept.username ? kept : null;
    },
    stopReminders,
    exported: async () => {
      await storeLists.ready();
      return {
        lists: storeLists.all().map(exportList),
        rewards: ownRewards(),
        otherStoredData: await storedOnDevice({ storage, lists: storeLists }),
      };
    },
    leaveFor: async (address) => {
      if (Platform.OS === 'web') window.location.assign(address);
      else await Linking.openURL(address);
    },
  };
}
