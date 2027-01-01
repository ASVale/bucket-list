import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { Collection } from '@/core';
import { countOf } from '@/core/schedule/words';
import { haptic } from '@/forms/shared/haptics';
import { useSettings, type OpeningSort } from '@/state/settings';
import { useStore } from '@/state/store';
import { useArchivedCollections } from '@/state/useList';

import { TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { InAccount } from '../InAccount';
import { SettingsPage } from '../SettingsPage';
import { restoreDeletedSamples } from '../data/samples';
import { Card, Choice, Fact, Job, Outcome, scrapText, Toggle } from '../pieces';

const SORTS: { sort: OpeningSort; label: string; line: string }[] = [
  { sort: 'rank', label: 'My order', line: 'As you arranged them, with what is done underneath.' },
  { sort: 'az', label: 'A–Z', line: 'By name, done or not.' },
  { sort: 'recent', label: 'Last done', line: 'What you ticked most recently comes first.' },
  { sort: 'score', label: 'Best score', line: 'What you rated highest comes first.' },
];

/** Archived lists, and how lists behave everywhere. */
export function ListsScreen() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const haptics = useSettings((state) => state.haptics);
  return (
    <SettingsPage
      title="Lists"
      left={
        <>
          <InAccount />
          <Archived />
          <Samples />
        </>
      }
      right={
        <>
          <Card title="What order they are in">
            <Job
              label="Arrange my lists"
              line="Lists stay in the order you put them. You can change it, and pin the ones that matter most, on your lists page."
              last
              onPress={() => router.navigate('/')}
            />
          </Card>
          <OpeningOrder />
          <Card title="How it feels" tilt={0.4}>
            <Toggle
              label="Small knocks"
              line={
                Platform.OS === 'web'
                  ? 'On a phone, ticking something off gives a small knock. There is nothing to feel in a browser.'
                  : 'Ticking something off gives a small knock. Your phone’s own setting for system haptics can also stop them.'
              }
              on={haptics}
              onChange={(on) => useSettings.getState().setHaptics(on)}
            />
            <Fact label="Sounds">
              <Text style={[scrapText.body, styles.said]}>None. The app never makes a noise while you use it.</Text>
            </Fact>
            <Fact label="Movement" last>
              <Text style={[scrapText.body, styles.said]}>
                {reduced
                  ? 'Reduced, because this device asks for that. Things fade instead of flying about.'
                  : 'Full. It follows this device: turn on “Reduce Motion” in its settings and things fade instead of flying about.'}
              </Text>
            </Fact>
          </Card>
        </>
      }
    />
  );
}

function OpeningOrder() {
  const openingSort = useSettings((state) => state.openingSort);
  return (
    <Card title="How a plain list opens">
      <View accessibilityRole="radiogroup" accessibilityLabel="How a plain list opens">
        {SORTS.map(({ sort, label, line }) => (
          <Choice
            key={sort}
            label={label}
            line={line}
            on={openingSort === sort}
            onPress={() => useSettings.getState().setOpeningSort(sort)}
          />
        ))}
      </View>
      <Text style={[scrapText.quiet, styles.note]}>
        You can still change it on the list. Checklists always open in their own order.
      </Text>
    </Card>
  );
}

function Samples() {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <Card title="Example lists" tilt={-0.3}>
      <Job
        label="Restore example lists"
        line="Brings back any you have deleted, fresh. What is ticked on them is only for show and does not count as yours."
        last
        onPress={() => {
          const count = restoreDeletedSamples();
          setSaid(count === 0 ? 'None were missing.' : `Brought back: ${count}.`);
        }}
      />
      <Outcome tone="good">{said}</Outcome>
    </Card>
  );
}

function Archived() {
  const archived = useArchivedCollections();
  const trackers = useStore((state) => state.trackers);
  const [said, setSaid] = useState<string | null>(null);
  const back = ({ id, title }: Collection) => {
    haptic.thud();
    useStore.getState().unarchiveList(id);
    setSaid(`${title} is back in your lists.`);
  };
  return (
    <Card title={archived.length === 0 ? 'No archived lists' : 'Archived lists'}>
      <Text style={scrapText.body}>
        {archived.length === 0
          ? 'When you are done with a list but want to keep it, choose “Archive it” in its settings and it waits here.'
          : 'Hidden from your lists, with every tick and note still on them.'}
      </Text>
      {archived.length > 0 ? (
        <View style={styles.archived}>
          {archived.map((list) => (
            <View key={list.id} style={styles.row}>
              <View style={styles.words}>
                <Text style={scrapText.strong}>{list.title}</Text>
                <Text style={scrapText.quiet}>{countOf(list.items.length + (trackers[list.id]?.customItems.length ?? 0), list.wording.noun)}</Text>
              </View>
              <TextButton label="Bring back" accessibilityLabel={`Bring ${list.title} back to your lists`} onPress={() => back(list)} />
            </View>
          ))}
        </View>
      ) : null}
      <Outcome tone="good">{said}</Outcome>
    </Card>
  );
}

const styles = StyleSheet.create({
  said: { flexGrow: 1, flexShrink: 1, flexBasis: 170, color: colors.ink },
  note: { marginTop: space.md },
  archived: { marginTop: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.rule },
  words: { flex: 1, minWidth: 0 },
});
