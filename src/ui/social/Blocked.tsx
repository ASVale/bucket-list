import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PersonCard } from '@/services/backend/types';
import { friendActions, useBlocked } from '@/state/social';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { colors, space } from '../tokens';
import { BackButton, Done, Pencilled, ProblemLine, ProblemSlip, SmallButton, Stuck, SugarPaper, useAct, useBack } from './bits';
import { LedgerTitle } from './ledger';
import { page } from './look';
import { firstName } from './words';
import { Lined } from '../Lined';

/** Everyone you have blocked, with the way back. */
export function Blocked() {
  const insets = useSafeAreaInsets();
  const back = useBack();
  const blocked = useBlocked();
  const [asking, setAsking] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const { busy, problem, run } = useAct();
  const unblock = async (person: PersonCard) => {
    setAsking(null);
    const result = await run(() => friendActions.unblock(person.id));
    if (result?.ok) setSaid(`${firstName(person.displayName)} is unblocked.`);
  };
  return (
    <View style={{ flex: 1 }}>
      <SugarPaper />
      <FlatList
        data={blocked.data ?? []}
        keyExtractor={(person) => person.id}
        extraData={[asking, busy]}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 72 }]}
        ListHeaderComponent={
          <>
            <BackButton onPress={back} />
            <LedgerTitle title="People you’ve blocked" under="You and they can’t see each other anywhere in the app. They aren’t told." />
            {said ? <Done>{said}</Done> : null}
            <ProblemLine error={problem} />
          </>
        }
        ListEmptyComponent={
          blocked.status === 'loading' ? <Pencilled label="Finding them" rows={2} height={64} />
            : blocked.error ? <ProblemSlip error={blocked.error} onAgain={() => void blocked.refresh()} />
            : <Stuck style={{ marginTop: space.lg }}><Text style={styles.text}>Nobody, and long may it last. If you need to, you can block someone from their page.</Text></Stuck>
        }
        renderItem={({ item }) => (
          <View>
            <View style={styles.line}>
              <Avatar id={item.avatarId} size={42} style={{ opacity: 0.5 }} />
              <View style={{ flex: 1 }}>
                <Lined style={styles.name} numberOfLines={1}>{item.displayName}</Lined>
                <Lined style={styles.text} numberOfLines={1}>@{item.username}</Lined>
              </View>
              <SmallButton label="Unblock" disabled={busy} accessibilityLabel={`Unblock ${item.displayName}`} onPress={() => setAsking(item.id)} />
            </View>
            {asking === item.id ? (
              <ConfirmSlip
                tone="offer" question={`Unblock ${firstName(item.displayName)} (@${item.username})?`}
                consequence="You’ll be able to find each other again. It doesn’t make you friends: one of you would have to ask."
                confirmLabel="Unblock" cancelLabel="Keep blocked" onCancel={() => setAsking(null)} onConfirm={() => void unblock(item)}
              />
            ) : null}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 72, paddingHorizontal: space.md, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.rule },
  name: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil },
});
