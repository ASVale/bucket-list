import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { roundNoun } from '../plain/wording';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { useFormTab, type FormTab } from '../shared/tabs';
import { Binding, Enamel, Pencil, Stack } from './Door';
import { DoorNotes } from './DoorNotes';
import { layoutPad } from './layout';
import { Magnets } from './Magnets';
import { colour } from './palette';
import { BareSheet, Sheet } from './Sheet';

/**
 * A shopping list as the pad on the fridge: strike things off in biro as you
 * go round, then tear the sheet off and the next one has your usuals on it. Two
 * magnets hold it up: the basket for what is left, the bag for what is in it.
 */
export default function FridgePad(props: ListFormProps) {
  const { actions, checklist, collection } = props;
  const { width, height, fontScale } = useStageDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const layout = useMemo(() => layoutPad(width, height, { top, bottom }, fontScale), [width, height, top, bottom, fontScale]);
  const { chrome, pad } = layout;
  const tabs = useFormTab(props);

  // The pad first, then what hangs beside it, so that opening is not one long wait.
  const beside = useDeferredValue(true, false);

  // One sheet per round. The one torn off keeps what was on it while it falls.
  const sheet = checklist?.rounds.completed ?? 0;
  const [torn, setTorn] = useState<{ sheet: number; tab: 'todo' | 'done'; props: ListFormProps } | null>(null);
  const [writing, setWriting] = useState(0);
  const [nudge, setNudge] = useState(0);
  const [turnTo, setTurnTo] = useState<{ aisle: string; at: number } | null>(null);
  /** What the page showing was turned to for. */
  const [toWrite, setToWrite] = useState(false);
  const turn = (tab: 'todo' | 'done') => {
    setTurnTo(null);
    setToWrite(false);
    tabs.setTab(tab);
  };
  const toAisle = (aisle: string) => {
    turn('todo');
    setTurnTo({ aisle, at: (turnTo?.at ?? 0) + 1 });
  };
  // A fresh sheet, whoever tore the last one off, starts at what there is to get.
  const [seen, setSeen] = useState(sheet);
  if (seen !== sheet) {
    setSeen(sheet);
    turn('todo');
  }
  const startAgain = checklist?.rounds.startAgain;
  const tear = () => {
    setTorn({ sheet, tab: tabs.tab, props });
    setNudge((count) => count + 1);
    startAgain?.();
  };
  const gone = useCallback(() => setTorn(null), []);
  const write = () => {
    haptic.tap();
    setNudge((count) => count + 1);
    if (!checklist) {
      actions.add();
      return;
    }
    if (tabs.tab === 'done') {
      turn('todo');
      setToWrite(true);
    }
    setWriting((count) => count + 1);
  };

  const turned = (tab: FormTab): FormTab => ({ ...tab, props: { ...tab.props, onPress: () => turn(tab.id) } });
  const sheets = [{ sheet, tab: tabs.tab, props, leaving: false }];
  if (torn && torn.sheet !== sheet) sheets.push({ ...torn, leaving: true });

  return (
    <View style={styles.door}>
      <Enamel width={width} height={height} />
      <View style={[styles.chrome, { left: chrome.x, top: chrome.y, width: chrome.w }]}>
        <ChromeButton kind="back" color={colour.ink} onPress={actions.back} />
        <View style={styles.pairOfKeys}>
          <ChromeButton kind="add" color={colour.ink} onPress={actions.add} />
          <ChromeButton kind="flip" color={colour.ink} onPress={actions.flip} />
        </View>
      </View>
      <Pencil layout={layout} label={`Write another ${collection.wording.noun} on the list`} onPress={write} nudge={nudge} />
      {beside && layout.door ? (
        <DoorNotes
          door={layout.door}
          grow={layout.grow}
          items={props.items}
          wording={collection.wording}
          round={roundNoun(collection.title)}
          rounds={checklist?.rounds}
          onAisle={toAisle}
        />
      ) : null}
      <View style={[styles.pad, { left: pad.x, top: pad.y, width: pad.w, height: pad.h }]}>
        <Stack layout={layout} />
        <BareSheet layout={layout} />
        {sheets.map((one) => (
          <Sheet
            key={`${one.sheet}-${one.tab}`}
            {...one.props}
            layout={layout}
            tab={one.tab}
            leaving={one.leaving}
            writing={writing}
            toWrite={toWrite}
            onList={() => turn('todo')}
            turnTo={turnTo}
            onTear={tear}
            onGone={gone}
          />
        ))}
        <Binding layout={layout} torn={sheet} />
      </View>
      <Magnets tabs={{ ...tabs, todo: turned(tabs.todo), done: turned(tabs.done) }} layout={layout} />
    </View>
  );
}

const styles = StyleSheet.create({
  door: { flex: 1, backgroundColor: colour.door, overflow: 'hidden' },
  chrome: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  pairOfKeys: { flexDirection: 'row' },
  pad: { position: 'absolute', transform: [{ rotate: '-0.7deg' }] },
});
