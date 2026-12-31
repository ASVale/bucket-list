import { use } from 'react';
import { StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { Drawn, Words } from './Drawn';
import { buttonSheet } from './draw/board';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Stencil } from './Stencil';
import { BoardWordsContext } from './wording';

/** Screwed to the top of the board when there is nothing left to do. */
export function Plaque({ metrics: m, height, lastDone }: { metrics: Metrics; height: number; lastDone: string }) {
  const words = use(BoardWordsContext);
  const w = Math.min(m.usable, 420);
  const h = height - 22;
  return (
    <View
      accessible
      accessibilityLabel={`${words.finished}.${lastDone ? ` The last went up on ${lastDone}.` : ''}`}
      style={{ position: 'absolute', left: (m.width - w) / 2, top: 12, width: w, height: h }}>
      <Drawn sheet={buttonSheet('yellow', w, h)} />
      <View style={styles.words}>
        <Stencil text={words.finished} color={C.black} width={w - 36} size={16 * m.text} minSize={8} align="center" />
        {lastDone ? <Words style={[styles.line, { fontSize: 13 * m.text }]}>{`${words.last} ${lastDone}`}</Words> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  line: { fontFamily: font.barlow.semibold, color: C.black, letterSpacing: 0.6, textTransform: 'uppercase' },
});
