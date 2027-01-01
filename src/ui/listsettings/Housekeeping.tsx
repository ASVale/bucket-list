import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { countOf, isExamplePicture } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError } from '@/services/backend/types';
import { groupListActions, showNewList, useGroups } from '@/state/social';
import { useStore, type ListMeta } from '@/state/store';
import type { ListState } from '@/state/useList';

import { LiveView } from '../a11y/Live';
import { saveAsSpreadsheet } from '../import/saveSheet';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { handOver, toChecklist, toExport, type Handed } from './exportList';
import { Scrap, scrapText } from './scraps';
import { sharingProblem } from './words';
import { PLAIN } from '@/ui/a11y/textScale';

type Told = Exclude<Handed, 'cancelled'> | 'downloaded';

const HANDED: Record<Told, string> = {
  downloaded: 'Saved. Look in your downloads.',
  shared: 'Passed on.',
  copied: 'Copied. Paste it wherever you want to keep it.',
  failed: 'That did not work. Try again.',
};

/** Copying, putting away, taking a copy out, throwing away. */
export function Housekeeping({ list, meta, onAsk }: { list: ListState; meta: ListMeta; onAsk: () => void }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [told, setTold] = useState<Told | null>(null);
  const [problem, setProblem] = useState<BackendError | null>(null);
  const groups = useGroups();
  const { collection, items, stats } = list;
  const { id, title, wording } = collection;

  const pass = async (text: string) => {
    setTold(null);
    const result = await handOver(title, text);
    if (result !== 'cancelled') setTold(result);
  };
  const home = () => {
    router.dismissAll();
    router.replace('/');
  };

  const notes = items.filter((item) => item.note).length;
  const pictures = items.filter((item) => item.picture && !isExamplePicture(item.picture.id)).length;
  const lost = [
    stats.done > 0
      ? `${countOf(stats.total, wording.noun)}, ${stats.done} of them ${wording.done}`
      : countOf(stats.total, wording.noun),
    stats.done > 0 ? 'every date and rating' : null,
    notes > 0 ? countOf(notes, 'note') : null,
    pictures > 0 ? countOf(pictures, 'picture') : null,
  ].filter(Boolean);
  const said = lost.join(', ').replace(/, ([^,]*)$/, ' and $1');
  const group = meta.visibility === 'group' ? groups.data?.find((one) => one.id === meta.groupId) : undefined;
  const mayTakeOut = group?.lists.some((one) => one.listId === id && one.canTakeOut) ?? false;
  const consequence =
    meta.origin === 'sample'
      ? `What you have done on it goes: ${said}. The example list itself can be put back, fresh, from Settings, then Lists.`
      : `This throws away ${said}. It cannot be undone.`;

  if (asking && group) {
    return (
      <ConfirmSlip
        question={`Take “${title}” out of ${group.name}?`}
        consequence="It goes for everybody in the group, with its comments. Nobody’s own lists are touched."
        confirmLabel="Take it out"
        cancelLabel="Leave it"
        onCancel={() => setAsking(false)}
        onShown={onAsk}
        onConfirm={() => {
          setAsking(false);
          void groupListActions.takeOut(group.id, id).then((result) => {
            if (!result.ok) {
              haptic.warned();
              setProblem(result.error);
              return;
            }
            haptic.slam();
            if (result.value.keptAs !== id) home();
          });
        }}
      />
    );
  }
  if (asking) {
    return (
      <ConfirmSlip
        question={`Delete “${title}”?`}
        consequence={consequence}
        confirmLabel="Delete it"
        cancelLabel="Keep it"
        onCancel={() => setAsking(false)}
        onShown={onAsk}
        onConfirm={() => {
          haptic.slam();
          home();
          // Once this page has gone, so that it never shows a missing list.
          setTimeout(() => useStore.getState().deleteList(id), 0);
        }}
      />
    );
  }

  return (
    <Scrap title="Housekeeping" tilt={0.3}>
      <Job
        label="Make a copy"
        text="The same things on it, none of them ticked. Whoever can see this one can see the copy."
        onPress={() => {
          const copy = useStore.getState().duplicateList(id);
          if (copy) void showNewList(copy, meta.visibility);
          if (copy) router.replace(`/list/${copy}/settings` as never);
        }}
      />
      {meta.archived ? (
        <Job
          label="Bring it back"
          text="It is archived at the moment. Everything on it is as you left it."
          onPress={() => useStore.getState().unarchiveList(id)}
        />
      ) : (
        <Job
          label="Archive it"
          text={`Hides it from your lists${flags.dueDates ? ' and from “due soon”' : ''}, with nothing lost. Bring it back whenever you like.`}
          onPress={() => {
            useStore.getState().archiveList(id);
            home();
          }}
        />
      )}
      <Job
        label="Send it as a checklist"
        text="Plain text with a box by each line. Leaves your notes out."
        onPress={() => void pass(toChecklist(collection, items))}
      />
      <Job
        label="Save as a spreadsheet"
        text="A CSV file for Excel, Numbers or Google Sheets, notes and all. It can be brought back in."
        onPress={() => {
          setTold(null);
          void saveAsSpreadsheet(title, items).then(setTold);
        }}
      />
      <Job
        label="Export everything"
        text="A data file (JSON) with every date, rating and note. For you, not for passing round."
        onPress={() => void pass(JSON.stringify(toExport(collection, items, new Date()), null, 2))}
      />
      <LiveView style={told ? styles.told : undefined}>
        {told ? <Text maxFontSizeMultiplier={PLAIN} style={told === 'failed' ? scrapText.problem : scrapText.good}>{HANDED[told]}</Text> : null}
      </LiveView>
      {!group || mayTakeOut ? (
        <Job
          label={group ? 'Take it out of the group' : 'Delete this list'}
          text="You will be asked first."
          destructive
          onPress={() => {
            haptic.warned();
            setProblem(null);
            setAsking(true);
          }}
        />
      ) : (
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>It is {group.name}’s list. Whoever put it there, or whoever runs the group, can take it out.</Text>
      )}
      <LiveView style={problem ? styles.told : undefined}>
        {problem ? <Text maxFontSizeMultiplier={PLAIN} style={scrapText.problem}>{sharingProblem(problem)}</Text> : null}
      </LiveView>
    </Scrap>
  );
}

function Job(props: { label: string; text: string; destructive?: boolean; onPress: () => void }) {
  return (
    <View style={styles.job}>
      <TextButton label={props.label} destructive={props.destructive} onPress={props.onPress} />
      <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.quiet, styles.jobText]}>{props.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  job: { paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  jobText: { marginTop: -6 },
  told: { paddingTop: space.md },
});
