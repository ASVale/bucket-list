import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { useLayout } from '../../layout';
import { colors } from '../../tokens';
import { usePane } from '../SettingsPage';
import { pathOf } from '../sections';
import { MenuColumn } from '../SettingsShell';
import { AccountScreen } from './AccountScreen';

/** The menu on its own; where the menu is always there, the first thing on it. */
export function SettingsHome() {
  const router = useRouter();
  const { width, gutter } = useLayout();
  if (usePane().beside) return <AccountScreen />;
  return (
    <View style={styles.fill}>
      <StatusBar style="dark" />
      <MenuColumn
        width={Math.min(width - gutter * 2, 460)}
        onOpen={(section) => router.push(pathOf(section))}
        onLeave={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.paper } });
