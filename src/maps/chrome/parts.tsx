import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { PAINTED } from '@/ui/a11y/textScale';

import type { DressWords, MapDress } from '../dress';
import { scaleBar } from '../geo/scaleBar';
import type { Filter } from '../model';
import { Icon, type IconName } from './icons';

const lift = '0 2px 8px rgba(0,0,0,0.22)';

/** A square control in the dress's own material. */
export function Knob(props: {
  dress: MapDress;
  icon: IconName;
  label: string;
  onPress(event: GestureResponderEvent): void;
  selected?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { dress, icon, label, onPress, selected, disabled, style } = props;
  const { chrome } = dress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={!!selected}
      aria-disabled={!!disabled}
      disabled={disabled}
      hitSlop={4}
      onPress={(event) => {
        haptic.tap();
        onPress(event);
      }}
      style={({ pressed }) => [
        styles.knob,
        {
          backgroundColor: selected ? chrome.accent : chrome.card,
          borderColor: selected ? chrome.accent : chrome.edge,
          borderRadius: chrome.radius,
          opacity: disabled ? 0.4 : 1,
          transform: [{ scale: pressed ? 0.94 : 1 }],
          boxShadow: lift,
        },
        style,
      ]}>
      <Icon name={icon} color={selected ? chrome.accentInk : chrome.ink} />
    </Pressable>
  );
}

/** Knobs joined into one block, like the zoom rocker on a real instrument. */
export function KnobStack({ dress, children }: { dress: MapDress; children: ReactNode }) {
  return (
    <View style={[styles.stack, { borderRadius: dress.chrome.radius + 1, backgroundColor: dress.chrome.edge, boxShadow: lift }]}>
      {children}
    </View>
  );
}

export function StackKnob(props: { dress: MapDress; icon: IconName; label: string; onPress(): void; selected?: boolean }) {
  const { dress, icon, label, onPress, selected } = props;
  const { chrome } = dress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={!!selected}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.stackKnob,
        { backgroundColor: selected ? chrome.accent : pressed ? chrome.edge : chrome.card },
      ]}>
      <Icon name={icon} color={selected ? chrome.accentInk : chrome.ink} />
    </Pressable>
  );
}

/**
 * The title, mounted the way the list's world would mount it: an airport
 * sign, a sticker, a brass plate, a specimen label or an index card.
 */
export const Cartouche = memo(function Cartouche(props: { dress: MapDress; title: string; subtitle: string; maxWidth: number }) {
  const { dress, title, subtitle, maxWidth } = props;
  const { chrome, type, cartouche } = dress;
  const text = type.titleUpper ? title.toUpperCase() : title;
  const larger = useWindowDimensions().fontScale > 1;
  const size = Math.min(type.titleSize, maxWidth < 190 ? type.titleSize - 4 : type.titleSize);

  const titleLine = (color: string) => (
    <Text
      maxFontSizeMultiplier={PAINTED}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      accessibilityRole="header"
      style={{ fontFamily: type.title, fontSize: size, lineHeight: size * 1.16, letterSpacing: type.titleSpacing ?? 0, color }}>
      {text}
    </Text>
  );
  const subLine = (color: string) => (
    <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={larger} minimumFontScale={0.75} style={{ fontFamily: type.mono, fontSize: 10, lineHeight: 13, letterSpacing: 0.6, color }}>
      {subtitle.toUpperCase()}
    </Text>
  );

  if (cartouche === 'sign') {
    return (
      <View style={[styles.sign, { maxWidth, backgroundColor: chrome.accent, boxShadow: lift }]}>
        <View style={styles.signMark}>
          <Icon name="globe" color={chrome.accent} size={18} weight={1.8} />
        </View>
        <View style={styles.signWords}>
          {titleLine(chrome.accentInk)}
          {subLine('rgba(11,11,12,0.72)')}
        </View>
      </View>
    );
  }
  if (cartouche === 'sticker') {
    return (
      <View style={[styles.sticker, { maxWidth, boxShadow: '0 2px 0 rgba(0,0,0,0.12), 0 4px 10px rgba(40,30,10,0.2)' }]}>
        <View style={[styles.stickerBand, { backgroundColor: chrome.accent }]} />
        {titleLine('#1D2B53')}
        {subLine(chrome.soft)}
      </View>
    );
  }
  if (cartouche === 'plate') {
    const screw = (
      <Svg width={11} height={11} viewBox="0 0 11 11">
        <Circle cx={5.5} cy={5.5} r={4.6} fill="#8C6A24" stroke="#5B4312" strokeWidth={0.8} />
        <Path d="M2.6 4 8.4 7" stroke="#3F2E0B" strokeWidth={1.1} strokeLinecap="round" />
      </Svg>
    );
    return (
      <View style={[styles.plate, { maxWidth, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5), 0 3px 8px rgba(0,0,0,0.4)' }]}>
        {screw}
        <View style={styles.plateWords}>
          {titleLine('#3A2A0B')}
          {subLine('#5B4312')}
        </View>
        {screw}
      </View>
    );
  }
  if (cartouche === 'label') {
    return (
      <View style={[styles.label, { maxWidth, backgroundColor: chrome.card, borderColor: chrome.soft, boxShadow: '0 2px 6px rgba(23,59,68,0.16)' }]}>
        <View style={[styles.labelInner, { borderColor: chrome.edge }]}>
          {titleLine(chrome.ink)}
          {subLine(chrome.soft)}
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.card, { maxWidth, backgroundColor: chrome.card, borderColor: chrome.edge, boxShadow: '0 2px 6px rgba(27,27,27,0.14)' }]}>
      <View style={styles.cardRed} />
      {titleLine(chrome.ink)}
      <View style={styles.cardBlue} />
      {subLine(chrome.soft)}
    </View>
  );
});

const FILTERS: Filter[] = ['all', 'done', 'todo'];

/** A swatch that tells done from not done by its drawing, not only its colour. */
function Swatch({ dress, kind, size = 14 }: { dress: MapDress; kind: Filter | 'next'; size?: number }) {
  const { sheet, chrome } = dress;
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Rect x={0.4} y={0.4} width={13.2} height={13.2} fill={chrome.card} />
      {kind === 'all' ? (
        <>
          <Path d="M1.5 12.5V1.5h11z" fill={sheet.done} />
          <Path d="M1.5 1.5h11v11h-11z" fill="none" stroke={chrome.ink} strokeWidth={1.2} />
        </>
      ) : kind === 'done' ? (
        <Rect x={1.5} y={1.5} width={11} height={11} fill={sheet.done} stroke={chrome.ink} strokeWidth={1.2} />
      ) : kind === 'todo' ? (
        <Rect x={1.5} y={1.5} width={11} height={11} fill={chrome.card} stroke={chrome.ink} strokeWidth={1.2} strokeDasharray="2.2 1.6" />
      ) : (
        <G>
          <Rect x={1.5} y={1.5} width={11} height={11} fill={sheet.next} stroke={chrome.ink} strokeWidth={1.2} />
          <Path d="M2 9l7-7M5 12l7-7" stroke={sheet.nextStripe} strokeWidth={1.3} opacity={0.6} />
        </G>
      )}
    </Svg>
  );
}

/**
 * The key, ruled like the box in the corner of a printed map, with how far
 * the list has got. Its rows are the filter.
 */
export const Key = memo(function Key(props: {
  dress: MapDress;
  words: DressWords;
  done: number;
  total: number;
  filter: Filter;
  onFilter(filter: Filter): void;
  next: { title: string; onPress(): void } | null;
  upright?: boolean;
}) {
  const { dress, words, done, total, filter, onFilter, next, upright } = props;
  const { chrome, type } = dress;
  const label = { all: words.all, done: words.done, todo: words.todo };
  const count = { all: total, done, todo: total - done };
  const lines = useWindowDimensions().fontScale > 1 ? 2 : 1;
  return (
    <View style={[styles.key, { backgroundColor: chrome.card, borderColor: chrome.edge, borderRadius: chrome.radius, boxShadow: lift }]}>
      <View style={styles.keyHead}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.keyProgress, { fontFamily: type.strong, color: chrome.ink }]}>
          {words.progress(done, total)}
        </Text>
        <View style={[styles.bar, { backgroundColor: chrome.edge }]}>
          <View style={[styles.barFill, { backgroundColor: chrome.done, width: `${total ? (done / total) * 100 : 0}%` }]} />
        </View>
      </View>
      <View accessibilityRole="radiogroup" style={[upright ? styles.keyRowsUpright : styles.keyRows, { borderTopColor: chrome.edge }]}>
        {FILTERS.map((option, index) => {
          const selected = filter === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={`Show ${label[option].toLowerCase()}, ${count[option]}`}
              onPress={() => {
                haptic.step();
                onFilter(option);
              }}
              style={[
                upright ? styles.keyRowUpright : styles.keyRow,
                index > 0 && (upright ? { borderTopWidth: StyleSheet.hairlineWidth } : { borderLeftWidth: StyleSheet.hairlineWidth }),
                { borderColor: chrome.edge, backgroundColor: selected ? chrome.accent : 'transparent' },
              ]}>
              <Swatch dress={dress} kind={option} />
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.keyLabel, { fontFamily: type.label, color: selected ? chrome.accentInk : chrome.ink }]}>
                {label[option]}
              </Text>
              {upright ? (
                <Text maxFontSizeMultiplier={PAINTED} style={[styles.keyCount, { fontFamily: type.mono, color: selected ? chrome.accentInk : chrome.soft }]}>{count[option]}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {next && upright ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${words.next}: ${next.title}. Show on the map`}
          onPress={next.onPress}
          style={[styles.keyRowUpright, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: chrome.edge }]}>
          <Swatch dress={dress} kind="next" />
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.keyLabel, { fontFamily: type.label, color: chrome.ink }]}>
            {words.next}
          </Text>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.keyNext, { fontFamily: type.label, color: chrome.soft }]}>
            {next.title}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
});

export function PillButton(props: {
  dress: MapDress;
  label: string;
  icon?: IconName;
  onPress(): void;
  quiet?: boolean;
  disabled?: boolean;
  grow?: boolean;
}) {
  const { dress, label, icon, onPress, quiet, disabled, grow } = props;
  const { chrome, type } = dress;
  const ink = quiet ? chrome.ink : chrome.accentInk;
  const larger = useWindowDimensions().fontScale > 1;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.pill,
        grow && styles.grow,
        {
          backgroundColor: quiet ? chrome.card : chrome.accent,
          borderColor: quiet ? chrome.edge : chrome.accent,
          borderRadius: Math.max(chrome.radius, 6),
          opacity: disabled ? 0.45 : 1,
          transform: [{ translateY: pressed ? 1 : 0 }],
        },
      ]}>
      {icon ? <Icon name={icon} color={ink} size={18} /> : null}
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={larger ? 2 : 1} style={[styles.pillText, larger && styles.pillWraps, { fontFamily: type.strong, color: ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A compass rose, drawn. North is up on every sheet. */
export const Compass = memo(function Compass({ color, paper, size = 46 }: { color: string; paper: string; size?: number }) {
  return (
    <Svg width={size} height={size * 1.18} viewBox="-26 -34 52 61" accessibilityLabel="North is up">
      <Circle r={17} fill="none" stroke={color} strokeWidth={0.8} />
      <Circle r={20.5} fill="none" stroke={color} strokeWidth={0.5} strokeDasharray="1 3.02" />
      <Path d="M0-24 4.2 0 0 24-4.2 0Z" fill={paper} stroke={color} strokeWidth={0.9} strokeLinejoin="round" />
      <Path d="M0-24 4.2 0H0Z" fill={color} />
      <Path d="M0 24-4.2 0H0Z" fill={color} />
      <Path d="M-24 0 0-4.2 24 0 0 4.2Z" fill={paper} stroke={color} strokeWidth={0.9} strokeLinejoin="round" />
      <Path d="M-24 0 0-4.2V0Z" fill={color} />
      <Path d="M24 0 0 4.2V0Z" fill={color} />
      <Path d="M-3.4-27.5v-6l6.8 6v-6" fill="none" stroke={color} strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
});

/** Kilometres above the line, miles below, as on a walker's map. */
export const ScaleBar = memo(function ScaleBar(props: { metresPerPoint: number; color: string; paper: string; font: string; maxLength?: number }) {
  const { metresPerPoint, color, paper, font, maxLength = 96 } = props;
  if (!(metresPerPoint > 0)) return null;
  const { metric, imperial } = scaleBar(metresPerPoint, maxLength);
  const width = Math.max(metric.length, imperial.length) + 2;
  return (
    <View accessible accessibilityLabel={`Scale: this bar is ${metric.label}`} style={styles.scale}>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.scaleText, { fontFamily: font, color }]}>{metric.label}</Text>
      <Svg width={width} height={11} viewBox={`0 0 ${width} 11`}>
        <Rect x={1} y={2} width={metric.length / 2} height={3} fill={color} />
        <Rect x={1 + metric.length / 2} y={2} width={metric.length / 2} height={3} fill={paper} />
        <Path d={`M1 2h${metric.length}v3H1zM1 5.5h${imperial.length}M1 5.5V9M${1 + imperial.length} 5.5V9`} fill="none" stroke={color} strokeWidth={1} />
      </Svg>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.scaleText, { fontFamily: font, color }]}>{imperial.label}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  knob: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  stack: { overflow: 'hidden', gap: 1, padding: 1 },
  stackKnob: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grow: { flexGrow: 1, flexShrink: 1 },

  sign: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6, paddingLeft: 6, paddingRight: 12, borderRadius: 5, flexShrink: 1 },
  signMark: { width: 32, height: 32, borderRadius: 3, backgroundColor: '#0B0B0C', alignItems: 'center', justifyContent: 'center' },
  signWords: { flexShrink: 1 },
  sticker: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingTop: 9, paddingBottom: 6, borderRadius: 7, transform: [{ rotate: '-1.6deg' }], flexShrink: 1, overflow: 'hidden' },
  stickerBand: { position: 'absolute', left: 0, right: 0, top: 0, height: 5 },
  plate: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 4, backgroundColor: '#D8B45A', borderWidth: 1, borderColor: '#8C6A24', flexShrink: 1 },
  plateWords: { flexShrink: 1, alignItems: 'center' },
  label: { padding: 3, borderWidth: 1, borderRadius: 3, flexShrink: 1 },
  labelInner: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 1 },
  card: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 6, borderWidth: StyleSheet.hairlineWidth, borderRadius: 3, flexShrink: 1, overflow: 'hidden' },
  cardRed: { position: 'absolute', left: 0, right: 0, top: 4, height: 1, backgroundColor: '#E0685C', opacity: 0.7 },
  cardBlue: { height: StyleSheet.hairlineWidth, backgroundColor: '#8FB1D9', marginTop: 2, marginBottom: 3, marginHorizontal: -12 },

  key: { borderWidth: 1, overflow: 'hidden' },
  keyHead: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 9, gap: 7 },
  keyProgress: { fontSize: 14, lineHeight: 18 },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4 },
  keyRows: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  keyRowsUpright: { borderTopWidth: StyleSheet.hairlineWidth },
  keyRow: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 },
  keyRowUpright: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  keyLabel: { fontSize: 13, lineHeight: 17, flexShrink: 1 },
  keyCount: { fontSize: 12, marginLeft: 'auto' },
  keyNext: { fontSize: 13, marginLeft: 'auto', flexShrink: 1, maxWidth: '55%' },

  pill: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderWidth: 1 },
  pillText: { fontSize: 15, lineHeight: 19 },
  pillWraps: { flexShrink: 1, textAlign: 'center' },

  scale: { alignItems: 'flex-start' },
  scaleText: { fontSize: 9.5, lineHeight: 12, letterSpacing: 0.3 },
});
