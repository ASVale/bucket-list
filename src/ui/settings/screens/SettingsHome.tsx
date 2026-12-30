import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { DeskPaper } from '../../launcher/DeskPaper';
import { useLayout } from '../../layout';
import { colors } from '../../tokens';
import { usePane } from '../DrawerPage';
import { pathOf } from '../sections';
import { CabinetColumn } from '../SettingsShell';
import { AccountScreen } from './AccountScreen';

/** The cabinet on its own; beside an open drawer, the first drawer. */
export function SettingsHome() {
  const router = useRouter();
  const { width, gutter } = useLayout();
  if (usePane().beside) return <AccountScreen />;
  return (
    <View style={styles.desk}>
      <StatusBar style="dark" />
      <DeskPaper />
      <CabinetColumn
        width={Math.min(width - gutter * 2, 460)}
        onOpen={(section) => router.push(pathOf(section))}
        onLeave={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    </View>
  );
}

const styles = StyleSheet.create({ desk: { flex: 1, backgroundColor: colors.paper } });
