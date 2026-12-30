import { Stack } from 'expo-router';

import { useLayout } from '@/ui/layout';
import { SettingsShell } from '@/ui/settings/SettingsShell';
import { colors } from '@/ui/tokens';

export const unstable_settings = { anchor: 'index' };

export default function SettingsLayout() {
  const { size } = useLayout();
  return (
    <SettingsShell>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
          // Beside the cabinet one drawer is swapped for another, in place.
          animation: size === 'regular' ? 'none' : 'default',
        }}
      />
    </SettingsShell>
  );
}
