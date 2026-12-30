import { PRIVACY_NOTICE_VERSION } from '@/core';
import { privacyPolicy } from '@/ui/settings/legal/privacyPolicy';
import { LegalScreen } from '@/ui/settings/screens/LegalScreen';

export default function PrivacyPolicy() {
  return <LegalScreen page={privacyPolicy} version={PRIVACY_NOTICE_VERSION} parent="/settings/privacy" />;
}
