import { StyleSheet, Text, View } from 'react-native';

import type { BadgeFamily } from '@/core/rewards/types';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger, wholeWords } from '../shell/larger';
import { Sketch } from '../sketch/Sketch';
import { colors } from '../tokens';

/** The flat colour behind one badge shown large, by what it is for. */
export const FAMILY_COLOUR: Record<BadgeFamily | 'awards' | 'levels', string> = {
  doing: '#F5DF9C',
  finishing: '#F3C3B6',
  variety: '#C3DEE8',
  opinions: '#DDD0EA',
  chance: '#F6D0A5',
  dates: '#B9DFD8',
  people: '#F3C6D2',
  calendar: '#CBD5EF',
  subjects: '#EBE3A2',
  awards: '#F3D888',
  levels: '#EFE5CB',
};

const NAME = { size: 13, leading: 16 } as const;

/** What a badge is called, and when it was earned or how far along it is. */
export function CellLabel({ children, note, marked = false, muted = false, room }: {
  children: string;
  note?: string;
  /** The one being looked at. */
  marked?: boolean;
  /** Not earned yet. */
  muted?: boolean;
  /** How wide its place is, so that larger text is not broken inside a word. */
  room: number;
}) {
  const { k, lines } = useLarger();
  const size = k > 1 ? wholeWords(children, NAME.size * k, room - 4, 0.62) : NAME.size;
  return (
    <View style={styles.label}>
      {marked ? <Sketch mark="swipe" color={colors.highlighter} seed={children.length} style={styles.swipe} /> : null}
      <Text
        style={[styles.name, muted && !marked && styles.muted, { fontSize: size, lineHeight: size * (NAME.leading / NAME.size) }]}
        numberOfLines={lines(3)} allowFontScaling={false}>
        {children}
      </Text>
      {note ? <Text style={styles.note} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { alignSelf: 'center', maxWidth: '100%', paddingHorizontal: 4, paddingVertical: 2, marginTop: 6 },
  swipe: { left: -4, right: -4 },
  name: { fontFamily: font.inter.semibold, letterSpacing: -0.1, color: colors.ink, textAlign: 'center' },
  muted: { fontFamily: font.inter.medium, color: '#4C5643' },
  note: { fontFamily: font.inter.regular, fontSize: 12.5, lineHeight: 17, color: '#4C5643', textAlign: 'center' },
});
