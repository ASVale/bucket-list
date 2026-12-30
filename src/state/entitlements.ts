/**
 * Which tier this device has, and whether its owner asked to hear when
 * membership opens. Kept on the device and sent nowhere.
 *
 * Screens: `useCan('year.book')`, `useIsMember()`. The tier is always free
 * unless the developer switches turn a preview on: there is no payment code.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { flags } from '@/config/flags';
import {
  can,
  FREE,
  isMember,
  isPlanId,
  restoreEntitlements,
  type Capability,
  type Entitlements,
  type PlanId,
  type Tier,
} from '@/core/entitlements';

/** Bump when the saved shape changes, and teach `migrate` the step. */
const ENTITLEMENTS_VERSION = 1;

/** "Tell me when it opens". No contact details: it is only a note to self. */
export interface Interest {
  planId: PlanId;
  at: string;
}

interface Saved {
  entitlements: Entitlements;
  interest: Interest | null;
}

interface EntitlementsState extends Saved {
  /** False until the saved tier has been read from the device. */
  hydrated: boolean;
  /** Developer screen only: try a tier on this device, or `free` to stop. */
  setPreview(tier: Tier, now?: Date): void;
  recordInterest(planId: PlanId, now?: Date): void;
  forgetInterest(): void;
  /** For "delete my data". */
  reset(): void;
}

function readInterest(saved: unknown): Interest | null {
  if (typeof saved !== 'object' || saved === null) return null;
  const { planId, at } = saved as Record<string, unknown>;
  return isPlanId(planId) && typeof at === 'string' ? { planId, at } : null;
}

export const useEntitlements = create<EntitlementsState>()(
  persist(
    (set) => ({
      entitlements: FREE,
      interest: null,
      hydrated: false,
      setPreview: (tier, now = new Date()) =>
        set({
          entitlements: tier === 'free' ? FREE : { tier, source: 'preview', since: now.toISOString() },
        }),
      recordInterest: (planId, now = new Date()) => set({ interest: { planId, at: now.toISOString() } }),
      forgetInterest: () => set({ interest: null }),
      reset: () => set({ entitlements: FREE, interest: null }),
    }),
    {
      name: 'bucket-list/entitlements',
      version: ENTITLEMENTS_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ entitlements, interest }) => ({ entitlements, interest }),
      // Version 1 is the first. Whatever comes back is checked in `merge`.
      migrate: (saved) => saved as Saved,
      merge: (saved, current) => {
        const { entitlements, interest } = (saved ?? {}) as Partial<Saved>;
        return {
          ...current,
          entitlements: restoreEntitlements(entitlements, flags.purchases),
          interest: readInterest(interest),
        };
      },
      onRehydrateStorage: () => () => {
        useEntitlements.setState({ hydrated: true });
      },
    },
  ),
);

/** May the person using this device do this? */
export function useCan(capability: Capability): boolean {
  return useEntitlements((state) => can(state.entitlements, capability));
}

export function useIsMember(): boolean {
  return useEntitlements((state) => isMember(state.entitlements));
}
