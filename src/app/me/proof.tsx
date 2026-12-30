import { Redirect } from 'expo-router';

import { ProofSheet } from '@/ui/rewards/art/ProofSheet';

/** Development only. */
export default function Proof() {
  return __DEV__ ? <ProofSheet /> : <Redirect href="/me" />;
}
