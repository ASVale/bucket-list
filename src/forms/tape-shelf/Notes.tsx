import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { SheetImage } from '../shared/SheetImage';
import { noteSheet } from './draw/furniture';
import type { Box } from './metrics';
import { C } from './palette';
import { Sticker } from './Sticker';

/** A note stuck to the back of an empty shelf. */
export function ShelfNote({ box, head, body, action }: { box: Box; head: string; body: string; action?: { words: string; onPress(): void } }) {
  const grown = useGrown();
  const w = Math.min(280 * grown, box.w - 48);
  // A line or two more of bigger words, where the shelf gives the note no more width.
  const h = Math.min(box.h - 24, (action ? 196 : 132) * grown + (w < 280 * grown ? 22 : 0));
  return (
    <View pointerEvents="box-none" style={[styles.place, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
      <View style={{ width: w, height: h, transform: [{ rotate: '-1.8deg' }] }}>
        <SheetImage sheet={noteSheet(Math.round(w), Math.round(h), null)} />
        <View style={styles.inside}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.head}>{head}</Text>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={4} style={styles.body}>{body}</Text>
          {action ? <View style={styles.key}><Sticker w={Math.min(200, w - 36)} accent={C.dymoBlue} words={action.words} label={action.words} onPress={action.onPress} /></View> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  inside: { flex: 1, paddingHorizontal: 18, paddingTop: 16 },
  head: { fontFamily: font.marker.regular, fontSize: 21, lineHeight: 25, color: C.noteInk },
  body: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 21, color: C.noteInk, marginTop: 5, paddingRight: 5 },
  key: { marginTop: 'auto', marginBottom: 14 },
});
