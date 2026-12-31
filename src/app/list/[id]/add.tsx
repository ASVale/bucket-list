import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { getCollection, useStore } from '@/state/store';
import { useList, type ListState } from '@/state/useList';
import { AddTo } from '@/ui/addto/AddTo';
import { useSuggesting } from '@/ui/addto/useSuggesting';
import { MissingCard } from '@/ui/sheets/MissingCard';
import { useCloseSheet } from '@/ui/sheets/Sheet';
import { colors } from '@/ui/tokens';

export default function AddToListSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const list = useList(id);
  const close = useCloseSheet(getCollection(id) ? id : undefined);
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: colors.card }} />;
  if (!list) {
    return (
      <MissingCard
        eyebrow="Nothing filed here"
        title="No such list"
        text="There is no list here to add to. It may have been thrown away."
        onClose={close}
      />
    );
  }
  return <Writing key={id} list={list} />;
}

function Writing({ list }: { list: ListState }) {
  return <AddTo list={list} lookup={useSuggesting(list.collection)} />;
}
