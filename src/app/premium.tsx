import { useLocalSearchParams } from 'expo-router';

import type { Entitlements } from '@/core/entitlements';
import { PremiumScreen, type PremiumScreenProps } from '@/ui/premium/PremiumScreen';

const since = '2026-12-28T09:00:00.000Z';

/** `/premium?show=member` and so on, for looking at states nobody can reach yet. */
const PRETEND: Record<string, Entitlements | 'loading'> = {
  loading: 'loading',
  member: { tier: 'full-set', source: 'purchase', since },
  'for-two': { tier: 'for-two', source: 'purchase', since },
  partner: { tier: 'for-two', source: 'partner', since },
};

export default function Premium() {
  const { show } = useLocalSearchParams<{ show?: string }>();
  const pretend: PremiumScreenProps['pretend'] = __DEV__ && show ? PRETEND[show] : undefined;
  return <PremiumScreen pretend={pretend} />;
}
