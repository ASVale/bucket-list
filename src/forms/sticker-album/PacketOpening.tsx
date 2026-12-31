import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import type { Board, BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import type { Metrics } from './metrics';
import { PacketArt } from './PacketArt';
import { PacketTear } from './PacketTear';
import { C } from './palette';
import { Slant } from './Slant';
import { SHIELD_PATH } from './Sticker';

export interface PacketOpeningProps {
  board: Board;
  metrics: Metrics;
  title: string;
  noun: string;
  /** What the sticker would be the next of: "away day", "film". */
  next: string;
  total: number;
  doubles: boolean;
  onDoubles(on: boolean): void;
  onAccept(): void;
  onShow(slot: BoardSlot): void;
  onAgain(): void;
  onClose(): void;
  onTogether?(): void;
}

/** The randomiser: a packet, torn open over the album. */
export function PacketOpening(props: PacketOpeningProps) {
  const { board, metrics: m, title, noun, next, total, doubles, onDoubles, onAccept, onShow, onAgain, onClose, onTogether } = props;
  const { pick } = board;
  const { slot } = pick;
  const modal = useModal(onClose);
  const revealed = pick.phase === 'revealed' && slot;

  // One size for the sticker, chosen so the controls always fit beneath it.
  const stickerH = Math.min(m.height * 0.42, (m.width * 0.62) / 0.77, 330);
  const stickerW = stickerH * 0.77;
  const stageTop = Math.max(m.top + 30, m.height * 0.4 - stickerH / 2 - 24);

  return (
    <Animated.View {...modal} aria-label="A packet of stickers" entering={FadeIn.duration(180)} style={styles.fill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Put the packet away"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.scrim]}
      />
      {slot ? (
        <PacketTear
          key={pick.roll}
          slot={slot}
          sequence={pick.sequence}
          width={stickerW}
          height={stickerH}
          top={stageTop}
          screen={m}
          title={title}
          revealed={Boolean(revealed)}
        />
      ) : (
        <NothingLeft top={stageTop} height={stickerH} width={stickerW} grown={m.grown} total={total} noun={noun} />
      )}

      {revealed || !slot ? (
        <Animated.View
          key={`controls-${pick.roll}`}
          entering={FadeInDown.duration(240)}
          pointerEvents="box-none"
          style={[styles.controls, { top: stageTop + stickerH + 24 }]}>
          {slot && pick.canAccept ? (
            <SlipButton primary label={`Make it my next ${next}`} onPress={onAccept} />
          ) : null}
          {slot?.got ? <SlipButton primary label="See it in the album" onPress={() => onShow(slot)} /> : null}
          {slot || doubles ? (
            <SlipButton label={slot ? 'Open another' : 'Open a packet'} primary={!slot} onPress={onAgain} />
          ) : null}
          <DoublesToggle on={doubles} onChange={onDoubles} />
          {slot && onTogether ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose it together instead"
              onPress={() => {
                haptic.tap();
                onTogether();
              }}
              style={({ pressed }) => [styles.together, { opacity: pressed ? 0.6 : 1 }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.toggleText, styles.togetherText]}>Choose it together instead</Text>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function NothingLeft({
  top,
  height,
  width,
  grown,
  total,
  noun,
}: {
  top: number;
  height: number;
  width: number;
  grown: number;
  total: number;
  noun: string;
}) {
  return (
    <View pointerEvents="none" style={[styles.nothing, { top, height }]}>
      <View style={{ width: width * 0.62, height: height * 0.56, overflow: 'hidden' }}>
        <PacketArt width={width * 0.62} height={height * 0.56} ends="top-bottom" part="body" tearAt={height * 0.1} />
      </View>
      <Slant size={25} color={C.white}>
        Nothing left to find
      </Slant>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.nothingText, { maxWidth: 270 * grown }]}>
        {total > 0
          ? `You have ${total === 1 ? `the only ${noun}` : `all ${total}`}. Include ones you've got to pull out a double.`
          : 'Add some to the album first.'}
      </Text>
    </View>
  );
}

/** A slip of sticker paper with words on it. */
function SlipButton({ label, primary = false, onPress }: { label: string; primary?: boolean; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.slip,
        primary ? styles.slipPrimary : styles.slipPlain,
        pressed && { transform: [{ scale: 0.97 }] },
      ]}>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit style={[styles.slipText, { color: primary ? C.ink : C.white }]}>{label}</Text>
    </Pressable>
  );
}

/** An empty slot that gets a shield stuck in it. */
function DoublesToggle({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  const press = useCallback(() => {
    haptic.tap();
    onChange(!on);
  }, [on, onChange]);
  return (
    <Pressable
      accessibilityRole="switch"
      aria-checked={on}
      accessibilityLabel="Include ones I've got"
      onPress={press}
      style={styles.toggle}>
      <View style={[styles.toggleSlot, on && styles.toggleStuck]}>
        {on ? (
          <Svg width={13} height={15} viewBox="0 0 40 46">
            <Path d={SHIELD_PATH} fill={C.blue} />
          </Svg>
        ) : null}
      </View>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.toggleText}>{"Include ones I've got"}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, zIndex: 50 },
  scrim: { backgroundColor: 'rgba(16,20,38,0.88)' },
  controls: { position: 'absolute', left: 24, right: 24, alignItems: 'center', gap: 10 },
  slip: {
    minHeight: 46,
    width: '100%',
    maxWidth: 300,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  slipPrimary: { backgroundColor: C.yellow, boxShadow: '0px 4px 10px rgba(0,0,0,0.35)' },
  slipPlain: { borderWidth: 1.6, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.65)' },
  slipText: { fontFamily: font.barlow.bold, fontSize: 18, letterSpacing: 0.4, textTransform: 'uppercase' },
  together: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, marginTop: -10 },
  togetherText: { textDecorationLine: 'underline' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12 },
  toggleSlot: {
    width: 22,
    height: 26,
    borderRadius: 3,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleStuck: { backgroundColor: C.white, borderStyle: 'solid', borderColor: C.white, transform: [{ rotate: '-4deg' }] },
  toggleText: { fontFamily: font.outfit.semibold, fontSize: 14.5, color: C.cream },
  nothing: { position: 'absolute', left: 24, right: 24, alignItems: 'center', justifyContent: 'center', gap: 8 },
  nothingText: {
    fontFamily: font.outfit.medium,
    fontSize: 14.5,
    lineHeight: 20,
    color: '#D5DAEA',
    textAlign: 'center',
  },
});
