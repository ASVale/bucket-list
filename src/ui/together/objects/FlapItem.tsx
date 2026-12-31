import IconPlaneDeparture from '@tabler/icons-react-native/IconPlaneDeparture';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import { useLettering } from '../../launcher/art/Words';
import { textFact } from '../../launcher/format';
import { foldLines } from './foldLines';
import { largerLine } from './larger';
import type { ItemObjectProps } from './shared';

const GAP = 2;

/** A country: its own row off the departure board. */
export function FlapItem({ collection, item, width, height, small }: ItemObjectProps) {
  const t = useLettering();
  const pad = small ? 8 : 13;
  const name = (textFact(item, 'board') ?? item.title).toUpperCase();
  // A small board has fewer, larger flaps, unless a word would be cut short.
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length));
  const columns = small ? Math.min(11, Math.max(7, longest)) : 11;
  const lines = foldLines(name, columns, 2);
  const tileW = (width - pad * 2 - GAP * (columns - 1)) / columns;
  const sign = small ? 22 : 34;
  const over = item.group ?? collection.title;
  const overSize = largerLine(over, small ? 12 : 18, t, width - pad * 2 - (small ? 18 : 46), 0.56);
  const room = height - pad * 2 - sign - 8;
  const tileH = Math.min(tileW * 1.7, (room - GAP * 2) / 2);
  return (
    <View style={[styles.board, { width, height, padding: pad }]}>
      <View style={[styles.sign, { height: sign }]}>
        {small ? null : <IconPlaneDeparture size={20} color="#0B0B0C" strokeWidth={2} />}
        <Text style={[styles.signText, { fontSize: overSize }]} allowFontScaling={false} numberOfLines={1}>
          {over}
        </Text>
      </View>
      <View style={styles.rows}>
        {(lines.length === 1 && !small ? [...lines, ''] : lines).map((line, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: columns }, (_, at) => (
              <View key={at} style={[styles.flap, { width: tileW, height: tileH }]}>
                <View style={[styles.top, { height: tileH / 2 }]} />
                <Text style={[styles.letter, { fontSize: tileW * 0.86, lineHeight: tileH }]} allowFontScaling={false}>
                  {line[at] ?? ''}
                </Text>
                <View style={[styles.split, { top: tileH / 2 - 0.5 }]} />
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={[styles.bracket, { left: width * 0.2 }]} />
      <View style={[styles.bracket, { right: width * 0.2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    backgroundColor: '#0B0B0C',
    borderRadius: 8,
    borderTopWidth: 1,
    borderColor: '#4A4A50',
    boxShadow: '4px 12px 18px rgba(30,24,14,0.42)',
  },
  sign: { backgroundColor: '#FFCC00', borderRadius: 4, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 9 },
  signText: { flex: 1, fontFamily: font.inter.semibold, color: '#0B0B0C' },
  rows: { flex: 1, justifyContent: 'center', gap: GAP * 2 },
  row: { flexDirection: 'row', gap: GAP },
  flap: { borderRadius: 3, backgroundColor: '#1E1E22', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#2A2A2F' },
  letter: { fontFamily: font.spaceMono.bold, color: '#F2F2F2', includeFontPadding: false },
  split: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#0B0B0C' },
  bracket: {
    position: 'absolute',
    top: -7,
    width: 16,
    height: 7,
    backgroundColor: '#8E8E93',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
});
