/**
 * The rest of the app: reading what has been earned, and resetting everything
 * when an account is deleted. Like `lists.ts`, this is the only file here that
 * knows about these stores. A new store that holds anything about the person
 * belongs in `resetOtherStores`.
 */
import { forget as forgetMapKey } from '@/forms/table-map/keyStore';
import { forgetLookups, useLookupSetting } from '@/services/lookup';
import { cancelAll } from '@/services/notifications';
import { eraseAllPictures } from '@/services/pictures';
import { useEntitlements } from '@/state/entitlements';
import { useLetterboxd } from '@/state/letterboxd';
import { refreshRewards, useRewardsStore } from '@/state/rewards';
import { useSettings } from '@/state/settings';
import { resetDesk } from '@/ui/home/deskStore';
import { useSheet } from '@/ui/import/sheetStore';
import { useDraft } from '@/ui/newlist/draft';

import type { ProfileBadge } from '../types';

export interface OwnRewards {
  level: number;
  /** Every badge earned, in any order. */
  badges: ProfileBadge[];
}

export function ownRewards(): OwnRewards {
  const { level, badges } = refreshRewards();
  return {
    level: level.level,
    badges: badges
      .filter(({ tier }) => tier > 0)
      .map(({ id, tier, tiers }) => {
        const at = tiers[tier - 1]?.earnedAt;
        return { badgeId: id, tier, ...(at === undefined ? {} : { at: new Date(at).toISOString() }) };
      }),
  };
}

/**
 * After signing out. Switched off as well as cancelled: `useReminderSync` would
 * otherwise put them back the next time the app is opened.
 */
export async function stopReminders(): Promise<void> {
  useSettings.getState().setReminders({ enabled: false });
  await cancelAll();
}

/** Call after the lists have been erased: rewards are worked out from them. */
export async function resetOtherStores(): Promise<void> {
  useRewardsStore.getState().reset();
  useSettings.getState().reset();
  useEntitlements.getState().reset();
  useLetterboxd.getState().reset();
  // Titles that were typed are kept with their answers, in memory too.
  useLookupSetting.getState().setOn(true);
  await forgetLookups();
  resetDesk();
  // A half-made list or an open spreadsheet is only in memory, but it is still the person's.
  useDraft.getState().clear();
  useSheet.getState().clear();
  // These are files, not saved data, so nothing else removes them.
  await eraseAllPictures();
  // A Google Maps key and the choice of map for a list of places: on a phone they are in the keychain,
  // which nothing else here reaches and which outlives the app's own storage.
  await forgetMapKey();
  // Reminders name lists and items, and live outside the app's own storage.
  await cancelAll();
}
