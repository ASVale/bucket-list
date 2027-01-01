import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AlsoTicked, CollectionId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useLive } from '@/state/live';
import { useGroupProgress } from '@/state/social';
import { useCollection } from '@/state/useList';
import { font } from '@/theme/fonts';

import { Faces } from '../../home/Faces';
import { openOnList } from '../../shell/openOnList';
import { StageProvider, useStageDimensions } from '../../shell/stage';
import { useWordSize } from '../../sketch/useWordSize';
import { dressOf } from './dress';
import { usePeople } from './people';
import { Mark, Toast, toastKey, type ToastWords } from './pieces';
import { alsoLine } from './useGroupList';
import { showAs } from './view';

const Told = createContext<(also: AlsoTicked | null) => void>(() => {});
/** Tells whoever is round the list what a tick on it did. Nobody is, round a list of one's own. */
export const useTellTicked = () => useContext(Told);

/**
 * A group's list in its full design, with a line over it that goes back to who has
 * ticked what. The design is drawn under the line, in what room is left.
 */
export function InFull({ listId, groupId, children }: { listId: CollectionId; groupId: string; children: ReactNode }) {
  useLive(true);
  const insets = useSafeAreaInsets();
  const { width, height, column } = useStageDimensions();
  const { scale } = useWordSize();
  const dress = dressOf(useCollection(listId)?.formId);
  const people = usePeople(groupId);
  const { refresh } = useGroupProgress(groupId, listId);
  const [toast, setToast] = useState<ToastWords | null>(null);
  const tall = Math.round(44 * Math.min(scale, 1.4));
  const under = useMemo(() => ({ ...insets, top: 0 }), [insets]);
  const gone = useCallback((key: number) => setToast((was) => (was?.key === key ? null : was)), []);
  const told = useCallback((also: AlsoTicked | null) => {
    void refresh();
    if (!also) return;
    setToast({
      key: toastKey(), title: alsoLine(also.title), tile: { listId: also.listId, title: also.title },
      action: { label: 'See it', spoken: `See it on your own ${also.title} list`, onPress: () => openOnList(also.listId, also.itemId) },
    });
    // The page's own `refresh` is a new one each time it is drawn, and does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, listId]);
  return (
    <View style={styles.fill}>
      <Pressable
        accessibilityRole="button" accessibilityLabel="See who ticked what" accessibilityHint="Goes back to the group’s page of this list"
        onPress={() => {
          haptic.tap();
          showAs(listId, 'shared');
        }}
        style={({ pressed }) => [styles.line, { paddingTop: insets.top, height: insets.top + tall, backgroundColor: dress.ground, opacity: pressed ? 0.9 : 1 }]}>
        {people.company ? <Faces company={people.company} size={26} /> : null}
        <Text maxFontSizeMultiplier={1.4} style={[styles.words, { color: dress.ink }]}>See who ticked what</Text>
        <Mark name="on" size={18} colour={dress.ink} />
      </Pressable>
      <View style={styles.fill}>
        <SafeAreaInsetsContext.Provider value={under}>
          <StageProvider width={width} height={height - insets.top - tall} column={column}>
            <Told.Provider value={told}>{children}</Told.Provider>
          </StageProvider>
        </SafeAreaInsetsContext.Provider>
      </View>
      {toast ? <Toast key={toast.key} words={toast} bottom={insets.bottom + 14} onGone={gone} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 12 },
  words: { flex: 1, fontFamily: font.inter.semibold, fontSize: 14.5, lineHeight: 20 },
});
