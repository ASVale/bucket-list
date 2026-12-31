import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { titleById } from '@/core/rewards';
import type { Rarity } from '@/core/rewards/types';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';
import { PLAIN } from '@/ui/a11y/textScale';

const LETTERING = [font.fraunces.semiboldItalic] as const;

/** The better the title, the better the thread. */
const WEAVE: Record<Rarity, { tape: string; thread: string; edge: string }> = {
  common: { tape: '#FFFEF8', thread: '#A8322C', edge: '#D9D2BF' },
  uncommon: { tape: '#FFFEF8', thread: '#1F3157', edge: '#1F3157' },
  scarce: { tape: '#1F3157', thread: '#F2EFE6', edge: '#BFC6CB' },
  rare: { tape: '#26211C', thread: '#EDC45C', edge: '#C99A2E' },
};

/**
 * A title: a woven name tape, the kind sewn into school jumpers. `sewn` shows
 * the stitches at each end; otherwise it lies loose.
 */
export function NameTape({ id, size = 17, sewn = false, on = '#8A7A55' }: { id: string; size?: number; sewn?: boolean; on?: string }) {
  const ready = useFontsReady(LETTERING);
  const title = titleById(id);
  if (!title) return null;
  const { tape, thread, edge } = WEAVE[title.rarity];
  return (
    <View style={[styles.tape, { backgroundColor: tape, paddingHorizontal: size * 0.95, paddingVertical: size * 0.3 }]}>
      <View style={[styles.selvedge, { top: 2, borderColor: edge }]} />
      <View style={[styles.selvedge, { bottom: 2, borderColor: edge }]} />
      <Text
        maxFontSizeMultiplier={PLAIN}
        style={{ fontFamily: ready ? LETTERING[0] : font.inter.semibold, fontSize: size, lineHeight: size * 1.35, color: thread, textAlign: 'center' }}>
        {title.name}
      </Text>
      {sewn ? (
        <>
          <Stitches side="left" color={on} />
          <Stitches side="right" color={on} />
        </>
      ) : null}
    </View>
  );
}

function Stitches({ side, color }: { side: 'left' | 'right'; color: string }) {
  return (
    <View style={[styles.stitches, side === 'left' ? { left: -3 } : { right: -3 }]}>
      <Svg width="100%" height="100%" viewBox="0 0 10 28" preserveAspectRatio="none">
        <Path d="M1 5L9 7M1 11L9 13M1 17L9 19M1 23L9 25" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  tape: { alignSelf: 'flex-start', maxWidth: '100%', borderRadius: 1, boxShadow: '1px 2px 3px rgba(50,40,20,0.24)' },
  selvedge: { position: 'absolute', left: 0, right: 0, height: 0, borderTopWidth: 1, borderStyle: 'dashed' },
  stitches: { position: 'absolute', top: 1, bottom: 1, width: 9 },
});
