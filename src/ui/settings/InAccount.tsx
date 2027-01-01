import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { bringBackCopy, dropCopy, syncNow, useSyncStatus } from '@/services/sync';
import { useStore } from '@/state/store';

import { LiveText } from '../a11y/Live';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { howItStands, whatWasLeft } from './inAccountWords';
import { Card, Job, Outcome, scrapText } from './pieces';

/** Whether the lists have reached the account, and what to do if they have not. Nothing for somebody without one. */
export function InAccount() {
  const status = useSyncStatus();
  const lists = useStore((state) => state.lists);
  const trackers = useStore((state) => state.trackers);
  const [trying, setTrying] = useState(false);
  if (status.state === 'off') return null;
  const { title, text, canTry } = howItStands(status);
  const left = status.trouble === 'refused' ? whatWasLeft(status.refused, lists, trackers) : [];
  const attempt = async () => {
    if (trying) return;
    setTrying(true);
    await syncNow();
    setTrying(false);
  };
  return (
    <>
      <Card title={title}>
        <LiveText style={scrapText.body} arrives={false} says={`${title}. ${text}`}>{text}</LiveText>
        {left.map(({ key, what, why }) => (
          <View key={key} style={styles.row}>
            <Text style={scrapText.strong}>{what}</Text>
            <Text style={scrapText.quiet}>{why}</Text>
          </View>
        ))}
        {canTry ? <TextButton label={trying ? 'Trying…' : 'Try again'} accessibilityLabel="Try to save to your account again" onPress={() => void attempt()} /> : null}
      </Card>
      {status.copy ? <Before at={status.copy.at} count={status.copy.lists} /> : null}
    </>
  );
}

/** The lists as they were before they were joined with the account's. */
function Before({ at, count }: { at: number; count: number }) {
  const [said, setSaid] = useState<{ tone: 'good' | 'problem'; text: string } | null>(null);
  const day = new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const bringBack = async () => {
    try {
      const brought = await bringBackCopy();
      setSaid({ tone: 'good', text: brought === 1 ? '1 list is back, at the end of your lists.' : `${brought} lists are back, at the end of your lists.` });
    } catch {
      setSaid({ tone: 'problem', text: 'The copy could not be read. Nothing has been changed.' });
    }
  };
  return (
    <Card title="As they were before" tilt={0.3}>
      <Text style={scrapText.body}>
        {`On ${day} the lists on this device were joined with your account. A copy of how they were is kept here for a month.`}
      </Text>
      {count > 0 ? (
        <Job
          label={count === 1 ? 'Bring back the copy of 1 list' : `Bring back the copy of ${count} lists`}
          line="They are put beside the ones you have now, and only you can see them. Nothing is taken away."
          onPress={() => void bringBack()}
        />
      ) : null}
      <Job label="Let the copy go" line="If everything is as it should be." last onPress={() => void dropCopy().catch(() => setSaid({ tone: 'problem', text: 'That did not work. Try again.' }))} />
      <Outcome tone={said?.tone ?? 'good'}>{said?.text ?? null}</Outcome>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: space.sm, marginTop: space.sm, borderTopWidth: 1, borderTopColor: colors.rule },
});
