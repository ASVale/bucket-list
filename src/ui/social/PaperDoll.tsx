import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Avatar } from '../avatars/Avatar';
import { paperOf } from '../avatars/registry';
import { steady } from './look';

/** Height as a share of width. */
export const DOLL_RATIO = 1.32;

export interface PaperDollProps {
  avatarId: string | null | undefined;
  /** Seeds what they are wearing. */
  id: string;
  width: number;
  /** Holding hands on that side; otherwise the arm is a wave. */
  left?: boolean;
  right?: boolean;
  /** Only pencilled in: asked, and not answered yet. */
  outline?: boolean;
  /** Every other doll in a chain is on the far side of the fold. */
  folded?: boolean;
}

/** One cut-out figure on a 100 × 132 grid. The head is laid on top. */
function bodyPath(left: boolean, right: boolean): string {
  const r = right ? 'Q82 60 100 66V80Q80 76 66 75' : 'Q78 58 86 44Q92 38 97 45Q96 62 82 72Q74 77 66 75';
  const l = left ? 'Q20 76 0 80V66Q18 60 38 57' : 'Q26 77 18 72Q4 62 3 45Q8 38 14 44Q22 58 38 57';
  return `M41 50H59L62 57${r}L70 104L73 130H55L50 108L45 130H27L30 104L34 75${l}Z`;
}

/** What they are wearing, cut from the same sheet: four sets of clothes. */
const CLOTHES = [
  // Dungarees.
  'M40 57V76M60 57V76M37 76H63V90H37ZM45 82H55V88H45Z',
  // A buttoned coat.
  'M50 57V106M54 66h.1M54 76h.1M54 86h.1M54 96h.1M35 90H45M55 90H65',
  // A striped jumper.
  'M36 64H64M35 71H65M34 78H66M33.5 85H66.5M33 92H67',
  // A scarf and belt.
  'M39 57Q50 65 61 57M57 61L61 78L55 79L53 63M33 92H67M48 89H53V95H48Z',
];

/**
 * A friend as a paper doll, from a chain cut out of folded paper. Friends are
 * joined by the hand; someone you have only asked is still a pencil outline.
 */
export const PaperDoll = memo(function PaperDoll(props: PaperDollProps) {
  const { avatarId, id, width, left = false, right = false, outline = false, folded = false } = props;
  const body = bodyPath(left, right);
  const head = width * 0.56;
  const paper = paperOf(avatarId);
  return (
    <View
      style={{ width, height: width * DOLL_RATIO }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden>
      <Svg width={width} height={width * DOLL_RATIO} viewBox="0 0 100 132" style={styles.art}>
        {outline ? (
          <Path d={body} fill="none" stroke="#5E544C" strokeWidth={1.6} strokeDasharray="5 4" strokeLinejoin="round" />
        ) : (
          <>
            <Path d={body} fill="#46301C" opacity={0.2} transform="translate(2 3)" />
            <Path d={body} fill={paper} />
            {folded ? <Path d={body} fill="#3C2814" opacity={0.09} /> : null}
            <Path
              d={CLOTHES[steady(id) % CLOTHES.length]}
              fill="none"
              stroke="#26211C"
              strokeOpacity={0.42}
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </Svg>
      <View style={[styles.head, { left: (width - head) / 2, opacity: outline ? 0.55 : 1 }]}>
        <Avatar id={avatarId} size={head} ring />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  head: { position: 'absolute', top: 0 },
});
