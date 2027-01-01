import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { FormId } from '@/core';
import { catalogue } from '@/forms/catalogue';
import { haptic } from '@/forms/shared/haptics';
import { canChooseStyle } from '@/core/entitlements';
import { useEntitlements } from '@/state/entitlements';
import { font } from '@/theme/fonts';
import { opens } from '@/ui/a11y/useModal';
import { miniatureFor } from '@/ui/launcher/miniatures';

import { Sketch } from '../sketch/Sketch';
import { colors, space, type } from '../tokens';
import { fetchStyleLettering } from './ahead';
import { orderStyles, styleAccess, styleInfo } from './info';
import { MiniObject, objectFit } from './MiniObject';
import { lookIn, sameList, type ListLook } from './previewData';

export interface SuggestedStyle {
  formId: FormId;
  /** "because it sounds like films" */
  reason: string;
}

export interface StyleCatalogueProps {
  look: ListLook;
  /** Sample list to borrow examples from while this one is empty. */
  sampleId?: string;
  current: FormId;
  /** What the list wears today is called something else on a list still being made. */
  currentLabel?: string;
  suggested?: SuggestedStyle | null;
  /** The one whose preview is open beside the catalogue, if any. */
  open?: FormId | null;
  onOpen: (formId: FormId) => void;
  width: number;
}

/** As many objects as are in view when the catalogue opens, on most screens. They come with it. */
const AT_ONCE = 3;
/** And then this many at a time. */
const A_TURN = 2;

/**
 * Every style as the object it would put on the home screen, wearing this
 * list's own name and progress. Objects swap sides down the page, like plates
 * in a printed catalogue. The words are all there at once; the objects further
 * down follow a couple at a time, each in a space already its size, so that opening
 * the catalogue does not hold the page up.
 */
export function StyleCatalogue(props: StyleCatalogueProps) {
  const { sampleId, current, currentLabel = 'In use', suggested, open, width } = props;
  // Choosing one gives a new look and a new `onOpen`. Only what differs is drawn again.
  const [look, setLook] = useState(props.look);
  if (look !== props.look && !sameList(look, props.look)) setLook(props.look);
  const latest = useRef(props.onOpen);
  useLayoutEffect(() => {
    latest.current = props.onOpen;
  });
  const onOpen = useCallback((formId: FormId) => latest.current(formId), []);
  // The order is settled when the catalogue opens: choosing must not shuffle it.
  const suggestedId = suggested?.formId ?? null;
  const ids = useMemo(() => orderStyles(suggestedId, null), [suggestedId]);
  const [drawn, setDrawn] = useState(AT_ONCE);
  const all = drawn >= ids.length;
  useEffect(() => {
    if (all) return;
    const timer = setTimeout(() => setDrawn((count) => count + A_TURN));
    return () => clearTimeout(timer);
  }, [drawn, all]);
  useEffect(fetchStyleLettering, []);
  let halves = 0;
  return (
    <View>
      {ids.map((formId, at) => {
        const wide = miniatureFor(formId).span === 'wide';
        const mirrored = !wide && halves++ % 2 === 1;
        return (
          <Plate
            key={formId}
            formId={formId}
            look={look}
            sampleId={sampleId}
            width={width}
            wide={wide}
            mirrored={mirrored}
            current={current === formId}
            currentLabel={currentLabel}
            open={open === formId}
            drawn={at < drawn}
            reason={suggestedId === formId ? (suggested?.reason ?? null) : null}
            onOpen={onOpen}
          />
        );
      })}
      <View style={styles.more}>
        <Sketch mark="box" dashed color={colors.faint} seed={12} />
        <Text style={styles.moreTitle}>More styles are being made</Text>
        <Text style={styles.moreText}>
          They will turn up here once they work. Changing style never touches what is on a list.
        </Text>
      </View>
    </View>
  );
}

interface PlateProps {
  formId: FormId;
  look: ListLook;
  sampleId?: string;
  width: number;
  wide: boolean;
  mirrored: boolean;
  current: boolean;
  currentLabel: string;
  open: boolean;
  /** Its object's turn has come. Until then there is the space for it. */
  drawn: boolean;
  reason: string | null;
  onOpen: (formId: FormId) => void;
}

const Plate = memo(function Plate(props: PlateProps) {
  const { formId, look, sampleId, width, wide, mirrored, current, currentLabel, open, drawn, reason, onOpen } = props;
  const reduced = useReducedMotion();
  const locked = useEntitlements((state) => !canChooseStyle(state.entitlements, styleAccess(formId)));
  const press = useSharedValue(0);
  const info = styleInfo(formId);
  const { name } = catalogue[formId];
  const worn = useMemo(() => (drawn ? lookIn(look, formId, sampleId) : null), [drawn, look, formId, sampleId]);

  const roomWidth = wide ? width - space.sm * 2 : Math.min(168, width * 0.42);
  const roomHeight = wide ? 150 : 168;
  const fit = objectFit(formId, roomWidth, roomHeight, 1.15);

  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={open || current}
      accessibilityLabel={[
        name,
        current ? currentLabel : null,
        reason ? `Suggested ${reason}` : null,
        locked ? 'For members' : null,
        info.becomes,
        `To tick: ${info.ticking}. Pick for me: ${info.picking}.`,
      ]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint="Shows your list in this style"
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 140 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={(event) => {
        opens(event);
        onOpen(formId);
      }}
      style={[
        styles.plate,
        wide ? styles.stacked : { flexDirection: mirrored ? 'row-reverse' : 'row' },
        open && styles.open,
      ]}>
      <View style={{ width: roomWidth, height: fit.height * fit.scale, alignItems: 'center' }}>
        {worn ? (
          <MiniObject
            look={worn}
            formId={formId}
            roomWidth={roomWidth}
            roomHeight={roomHeight}
            maxScale={1.15}
            press={press}
          />
        ) : null}
      </View>
      <View style={wide ? styles.wordsBelow : styles.words}>
        <View style={styles.nameRow}>
          <View>
            {current ? <Sketch mark="swipe" color={colors.highlighter} seed={name.length} style={styles.swipe} /> : null}
            <Text style={styles.name}>{name}</Text>
          </View>
          {current ? <Text style={styles.tag}>{currentLabel}</Text> : null}
          {locked ? <Text style={styles.tag}>Members</Text> : null}
        </View>
        {reason ? <Text style={styles.reason}>Suggested {reason}</Text> : null}
        <Text style={styles.how}>
          <Text style={styles.verb}>Tick </Text>
          {info.ticking}
        </Text>
        <Text style={styles.how}>
          <Text style={styles.verb}>Pick for me </Text>
          {info.picking}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  plate: {
    alignItems: 'center',
    gap: space.lg,
    paddingVertical: space.xl,
    paddingHorizontal: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  stacked: { alignItems: 'stretch' },
  open: { backgroundColor: 'rgba(255,225,77,0.16)' },
  words: { flex: 1, minWidth: 0, gap: space.xs },
  wordsBelow: { gap: space.xs, paddingHorizontal: space.sm },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  swipe: { left: -6, right: -7, top: 0, bottom: 0 },
  name: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 25, letterSpacing: -0.3, color: colors.ink },
  tag: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: colors.ink },
  reason: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 22, color: colors.tickGreen },
  how: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  verb: { fontFamily: font.inter.semibold, color: colors.ink },
  more: { marginTop: space.xl, padding: space.lg, gap: space.xs },
  moreTitle: { fontFamily: font.inter.semibold, fontSize: type.body, color: colors.ink },
  moreText: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
});
