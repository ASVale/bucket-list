import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import type { Pretend } from '@/services/letterboxd';
import { useFeedIsOn, useLetterboxd } from '@/state/letterboxd';

import { Card, scrapText, Toggle } from '../settings/pieces';
import { Chip } from '../sheets/Chip';
import { space } from '../tokens';

const ANSWERS: { id: Pretend | null; label: string }[] = [
  { id: null, label: 'The real one' }, { id: 'films', label: 'Four films' }, { id: 'unknown', label: 'Nobody' },
  { id: 'closed', label: 'Private' }, { id: 'busy', label: 'Busy' }, { id: 'offline', label: 'Offline' }, { id: 'changed', label: 'Unreadable' },
];

/** For development: the card in a films list's settings without the flag, and a made-up diary behind it. */
export function LetterboxdTrial() {
  const { trying, pretend, setTrial } = useLetterboxd();
  const on = useFeedIsOn();
  return (
    <Card title="Keeping up with Letterboxd" tilt={0.3}>
      <Toggle
        label="Show the card on films lists"
        line="Only in this build. Shipped, it is off until the flag is set."
        on={on}
        disabled={flags.letterboxdFeed}
        onChange={(next) => setTrial(next, pretend)}
      />
      {on ? (
        <>
          <Text style={[scrapText.quiet, styles.which]}>What answers when it looks. All but the first are made up here and ask nobody.</Text>
          <View style={styles.chips}>
            {ANSWERS.map(({ id, label }) => <Chip key={label} label={label} on={pretend === id} onPress={() => setTrial(trying, id)} />)}
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  which: { marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
});
