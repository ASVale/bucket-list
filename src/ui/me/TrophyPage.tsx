import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/state/store';

import { useLayout } from '../layout';
import { levelKey } from '../rewards/words';
import { BackButton, useBack } from '../social/bits';
import { space } from '../tokens';
import { sage, SagePaper } from './look';
import { TrophyDetail } from './TrophyDetail';

/** One trophy on a page of its own. */
export function TrophyPage() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = useBack('/me/trophies' as never);
  const { width: screen, gutter } = useLayout();
  const hydrated = useStore((state) => state.hydrated);
  const width = Math.min(screen - insets.left - insets.right - gutter * 2, 500);
  return (
    <View style={styles.fill}>
      <SagePaper />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxxl }}>
        <View style={{ width }}>
          <BackButton onPress={back} />
          <View style={styles.gap} />
          {hydrated ? <TrophyDetail key={id} id={id} width={width} onLevel={(n) => router.setParams({ id: levelKey(n) })} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sage.paper },
  gap: { height: space.sm },
});
