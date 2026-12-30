import { useEffect, useState } from 'react';

import { flags } from '@/config/flags';
import { useEntitlements } from '@/state/entitlements';

import type { AdSlotProps } from './AdSlot';
import { ClassifiedAd } from './ClassifiedAd';
import { adProvider } from './houseProvider';
import { mayPlaceAd } from './policy';
import type { Ad } from './types';

/** Slots on show, by placement: a second one for the same place stays empty. */
const taken = new Map<string, symbol>();

/** The working half of `AdSlot`. Import `AdSlot`, never this. */
export default function OpenSlot({ placement, itemsBefore, usingSince }: AdSlotProps) {
  const hydrated = useEntitlements((state) => state.hydrated);
  const entitlements = useEntitlements((state) => state.entitlements);
  const [openedAt] = useState(() => new Date());
  const [ad, setAd] = useState<Ad | null>(null);

  // Until the saved tier is read this may be a member, so show nothing.
  const allowed =
    hydrated &&
    mayPlaceAd({ switchedOn: flags.ads, entitlements, placement, itemsBefore, usingSince, now: openedAt });

  useEffect(() => {
    if (!allowed || taken.has(placement)) return;
    const claim = Symbol(placement);
    taken.set(placement, claim);
    let live = true;
    (async () => {
      const consent = await adProvider.consent();
      if (!live || (consent !== 'granted' && consent !== 'not-needed')) return;
      const loaded = await adProvider.load(placement);
      if (live) setAd(loaded);
    })().catch(() => {});
    return () => {
      live = false;
      if (taken.get(placement) === claim) taken.delete(placement);
    };
  }, [allowed, placement]);

  if (!allowed || !ad) return null;
  return (
    <ClassifiedAd
      ad={ad}
      onHide={() => {
        adProvider.hide(ad.id);
        setAd(null);
      }}
      onReport={
        adProvider.report
          ? () => {
              adProvider.report?.(ad.id).catch(() => {});
              adProvider.hide(ad.id);
              setAd(null);
            }
          : undefined
      }
    />
  );
}
