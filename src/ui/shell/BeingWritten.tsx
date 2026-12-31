import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/theme/fonts';

import { DeskPaper, DeskPencil } from '../launcher/DeskPaper';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import type { TabName } from './badges';
import { TabIcon, TABS } from './tabs';

/**
 * A stand-in for a tab whose page is still being made: a card with its heading
 * written and the pencil left lying on it. Delete this file when no tab uses it.
 */
export function BeingWritten({ tab: name, lines }: { tab: TabName; lines: readonly string[] }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tab = TABS.find((one) => one.name === name) ?? TABS[0];
  return (
    <View style={[styles.desk, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <DeskPaper />
      <ScrollView style={styles.fill} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <View style={styles.headRow}>
          <TabIcon tab={tab} size={34} on />
          <Text style={styles.title} accessibilityRole="header">
            {tab.label}
          </Text>
        </View>
        <View style={styles.red} />
        {lines.map((line) => (
          <View key={line} style={styles.line}>
            <Text style={styles.text}>{line}</Text>
          </View>
        ))}
        <View style={styles.line}>
          <View style={styles.pencil}>
            <DeskPencil width={112} />
          </View>
        </View>
        <Text style={styles.note}>This page is still being written.</Text>
        <TextButton label="Back to your lists" onPress={() => router.navigate('/')} />
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    width: '86%',
    maxWidth: 440,
    backgroundColor: colors.card,
    borderRadius: 4,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.md,
    transform: [{ rotate: '-1.2deg' }],
    boxShadow: '4px 10px 20px rgba(50,40,20,0.24)',
  },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 36, letterSpacing: -0.8, color: colors.ink },
  red: { height: 2, backgroundColor: colors.margin, marginHorizontal: -space.xl, marginTop: space.md },
  line: { minHeight: 46, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.rule },
  text: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  pencil: { alignSelf: 'flex-end' },
  note: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: space.lg },
});
