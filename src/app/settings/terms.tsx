import { TERMS_VERSION } from '@/core';
import { terms } from '@/ui/settings/legal/terms';
import { LegalScreen } from '@/ui/settings/screens/LegalScreen';

export default function Terms() {
  return <LegalScreen page={terms} version={TERMS_VERSION} parent="/settings/about" />;
}
