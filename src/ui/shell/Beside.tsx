import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { FormId } from '@/core';
import { catalogue } from '@/forms/catalogue';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useObjectFonts } from '@/theme/loading';
import { PLAIN } from '@/ui/a11y/textScale';

import { spineLook } from '../home/spineLook';
import { progressLine, setName } from '../launcher/format';
import { colors, space } from '../tokens';
import { useLarger } from './larger';

/** Narrower than this and the writing goes up the side instead. */
const UPRIGHT = 150;

/** Grounds too busy to write on: there it goes on a plaque. */
const BUSY: ReadonlySet<FormId> = new Set<FormId>(['date-due-slip', 'sticker-album', 'shadow-board', 'water-vials', 'the-hob', 'contour-map']);

interface BesideProps {
  list: ListState;
  /** The room between the rail and the form. */
  width: number;
  height: number;
  top: number;
  /** The ground is dark, so the writing on it is light. */
  dark: boolean;
}

/** On the wall beside an open list: its name, how far along it is, and what is next. */
export function Beside({ list, width, height, top, dark }: BesideProps) {
  const { collection, stats, next, done } = list;
  const { k } = useLarger();
  const lettered = useObjectFonts(collection.formId);
  const look = spineLook(collection);
  const ink = dark ? '#F6E9C9' : colors.ink;
  const family = lettered ? look.family : font.inter.bold;
  const caps = look.caps ? ('uppercase' as const) : ('none' as const);
  const line = progressLine(stats, collection.wording);
  const last = done[0];
  const plaque = BUSY.has(collection.formId) ? [styles.plaque, { backgroundColor: catalogue[collection.formId].backdrop }] : null;

  if (width < UPRIGHT) {
    const room = Math.min(height * 0.62, 640);
    const name = setName(collection.title, {
      width: room / k, ratio: 0.56, lines: 1,
      // Larger, the two lines still have to go side by side in the room there is.
      ...(k === 1 ? { min: 20, max: 34 / look.scale } : { min: 12, max: Math.max(12, Math.min(34, ((width - 20) / k - 18) / 1.2) / look.scale) }),
    });
    const size = name.size * look.scale;
    return (
      <View
        accessible
        accessibilityLabel={`${collection.title}, ${line}`}
        pointerEvents="none"
        style={[styles.turned, { maxWidth: room, height: width - 20, left: width - 10, top: top + space.xl }, plaque]}>
        <Text numberOfLines={1} maxFontSizeMultiplier={PLAIN} style={{ fontFamily: family, fontSize: size, lineHeight: size * 1.2, color: ink, textTransform: caps }}>
          {name.text}
        </Text>
        <Text numberOfLines={1} maxFontSizeMultiplier={PLAIN} style={[styles.line, { color: ink }]}>{line}</Text>
      </View>
    );
  }

  const room = width - space.xl * 2;
  const name = setName(collection.title, { width: room / k, ratio: 0.56, min: k > 1 ? 13 : 18, max: 34 / look.scale, lines: 4 });
  const size = name.size * look.scale;
  return (
    <View pointerEvents="none" style={[styles.upright, { width: room, left: space.xl, top: top + space.xl }, plaque && [plaque, styles.plaqueUpright, { width: width - 28 }]]}>
      <View accessible accessibilityLabel={`${collection.title}, ${line}`}>
        <Text maxFontSizeMultiplier={PLAIN} style={{ fontFamily: family, fontSize: size, lineHeight: size * 1.16, color: ink, textTransform: caps, paddingRight: 4 }}>
          {name.text}
        </Text>
        <Text maxFontSizeMultiplier={PLAIN} style={[styles.line, { color: ink, marginTop: space.sm }]}>{line}</Text>
        <Ruled width={room} part={stats.total ? stats.done / stats.total : 0} ink={ink} mark={dark ? colors.highlighter : colors.margin} />
      </View>
      {next ? <Fact label="Next" text={next.title} ink={ink} /> : null}
      {last ? <Fact label={`Last ${collection.wording.done}`} text={last.title} ink={ink} /> : null}
    </View>
  );
}

function Fact({ label, text, ink }: { label: string; text: string; ink: string }) {
  const { lines } = useLarger();
  return (
    <View accessible accessibilityLabel={`${label}: ${text}`} style={styles.fact}>
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.label, { color: ink }]}>{label}</Text>
      <Text numberOfLines={lines(3)} maxFontSizeMultiplier={PLAIN} style={[styles.text, { color: ink }]}>{text}</Text>
    </View>
  );
}

/** A line ruled by hand, gone over as far as the list has got. */
function Ruled({ width, part, ink, mark }: { width: number; part: number; ink: string; mark: string }) {
  const at = Math.max(0, Math.min(1, part)) * (width - 6) + 3;
  return (
    <Svg width={width} height={12} style={{ marginTop: space.sm }}>
      <Path d={`M3 6.6Q${width / 2} 4.8 ${width - 3} 6.4`} stroke={ink} strokeOpacity={0.4} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      {part > 0 ? <Path d={`M3 6.6Q${at / 2} 4.6 ${at} 5.8`} stroke={mark} strokeWidth={4.4} strokeLinecap="round" fill="none" /> : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  upright: { position: 'absolute' },
  // Read from the top down, as the spine of a book is.
  turned: { position: 'absolute', justifyContent: 'center', transformOrigin: 'top left', transform: [{ rotate: '90deg' }] },
  plaque: { borderRadius: 4, paddingHorizontal: 14, borderWidth: 1, borderColor: 'rgba(60,44,16,0.28)', boxShadow: '1px 3px 7px rgba(50,34,10,0.28)' },
  // Its writing stays where it would be without one.
  plaqueUpright: { left: 14, paddingHorizontal: 9, paddingVertical: 14 },
  line: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 18 },
  fact: { marginTop: space.lg },
  label: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, opacity: 0.86 },
  text: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20 },
});
