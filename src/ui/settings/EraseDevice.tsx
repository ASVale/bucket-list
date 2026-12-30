import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';

import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { TextButton } from '../sketch/buttons';
import { space } from '../tokens';
import { eraseDevice } from './data/erase';
import { Card, Outcome, scrapText } from './pieces';
import { problemOf } from './problem';

interface EraseDeviceProps {
  title: string;
  /** What brings somebody to it here. */
  why?: string;
  onShown?: () => void;
  /** What to do afterwards, if not to go home. */
  onErased?: () => void;
}

/** Everything on the device, account or no account. */
export function EraseDevice({ title, why, onShown, onErased }: EraseDeviceProps) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    haptic.slam();
    const result = await eraseDevice();
    if (result.ok) {
      // The entry guard sends home on to the welcome page.
      if (onErased) onErased();
      else router.replace('/' as Href);
      return;
    }
    setBusy(false);
    setAsking(false);
    setProblem(problemOf(result.error, 'Some of it may be gone already.'));
  };
  return (
    <View style={styles.pair}>
      <Card title={title}>
        {why ? <Text style={scrapText.body}>{why}</Text> : null}
        {asking ? null : (
          <TextButton label="Erase everything on this device" destructive onPress={() => setAsking(true)} />
        )}
        <Outcome tone="problem">{problem}</Outcome>
      </Card>
      {asking ? (
        <ConfirmSlip
          question="Erase everything on this device?"
          consequence="Every list, tick and note goes, and every account that has signed in here, at once and for good."
          confirmLabel={busy ? 'Erasing…' : 'Erase it all'}
          cancelLabel="Keep everything"
          onShown={onShown}
          onCancel={() => setAsking(false)}
          onConfirm={() => void run()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ pair: { gap: space.lg } });
