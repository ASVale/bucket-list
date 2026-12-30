import { Redirect } from 'expo-router';

import { DeveloperScreen } from '@/ui/settings/screens/DeveloperScreen';
import { showDeveloper } from '@/ui/settings/sections';

export default function Developer() {
  return showDeveloper ? <DeveloperScreen /> : <Redirect href="/settings" />;
}
