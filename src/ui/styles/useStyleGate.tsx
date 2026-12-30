import type { FormId } from '@/core';
import { canChooseStyle } from '@/core/entitlements';
import { catalogue } from '@/forms/catalogue';
import { useEntitlements } from '@/state/entitlements';
import { useUpsell } from '@/ui/premium';

import { styleAccess } from './info';

/**
 * Stands between choosing a style and wearing it. Free styles go straight
 * through; a paid one shows the membership slip instead. Render `slip` on the
 * same screen.
 */
export function useStyleGate(onUse: (formId: FormId) => void) {
  const upsell = useUpsell();
  const use = (formId: FormId) => {
    const allowed = canChooseStyle(useEntitlements.getState().entitlements, styleAccess(formId));
    if (allowed || upsell.check('styles.all', { title: catalogue[formId].name })) onUse(formId);
  };
  return { use, slip: upsell.slip };
}
