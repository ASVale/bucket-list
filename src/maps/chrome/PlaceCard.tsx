import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { dayMonthYear, score, stamp } from '@/forms/shared/dates';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';

import type { DressWords, MapDress } from '../dress';
import { pinArt } from '../pins/art';
import { SvgArt } from '../pins/SvgArt';
import { Icon } from './icons';
import { Knob, PillButton } from './parts';

export interface PlaceCardProps {
  dress: MapDress;
  words: DressWords;
  item: ItemView;
  isNext: boolean;
  /** The picker chose it: say so, and offer another go. */
  picked: boolean;
  /** Countries are shown by a swatch of their state, not a pin. */
  region: boolean;
  onOpen(): void;
  onMakeNext(): void;
  onAgain(): void;
  onClose(): void;
}

/**
 * The selected place, on a card from the list's own world: a flap from the
 * board, a sticker, a beer mat, a specimen tag or an index card.
 */
export const PlaceCard = memo(function PlaceCard(props: PlaceCardProps) {
  const { dress, words, item, isNext, picked, region, onOpen, onMakeNext, onAgain, onClose } = props;
  const { chrome, type, card, sheet } = dress;
  const done = item.status === 'done';
  const art = useMemo(() => pinArt(dress, item, isNext), [dress, item, isNext]);
  const flap = card === 'flap';

  const when = done ? (flap ? stamp(item.doneAt) : dayMonthYear(item.doneAt)) : '';
  const state = done ? words.done : isNext ? words.next : words.todo;
  const stateInk = done ? chrome.done : isNext ? chrome.next : chrome.todo;
  const rating = done ? score(item.score) : '';

  const surface =
    card === 'sticker'
      ? { borderRadius: 10, borderWidth: 4, borderColor: '#FFFFFF', boxShadow: '0 2px 0 rgba(0,0,0,0.1), 0 8px 22px rgba(40,30,10,0.28)' }
      : card === 'mat'
        ? { borderRadius: 18, borderWidth: 1, borderColor: chrome.edge, boxShadow: '0 8px 22px rgba(0,0,0,0.45)' }
        : card === 'tag'
          ? { borderRadius: 6, borderWidth: 1, borderColor: chrome.edge, boxShadow: '0 8px 20px rgba(23,59,68,0.22)' }
          : card === 'index'
            ? { borderRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: chrome.edge, boxShadow: '0 8px 20px rgba(27,27,27,0.2)' }
            : { borderRadius: 8, borderWidth: 1, borderColor: chrome.edge, boxShadow: '0 10px 26px rgba(0,0,0,0.6)' };

  return (
    <View
      accessibilityLabel={`${item.title}, ${state}${when ? `, ${dayMonthYear(item.doneAt)}` : ''}`}
      style={[styles.card, { backgroundColor: chrome.card }, surface]}>
      {card === 'mat' ? <View pointerEvents="none" style={[styles.matRing, { borderColor: chrome.edge }]} /> : null}
      {card === 'index' ? <View pointerEvents="none" style={styles.indexRule} /> : null}
      {card === 'tag' ? (
        <View pointerEvents="none" style={styles.tagHole}>
          <Svg width={16} height={16} viewBox="0 0 16 16">
            <Circle cx={8} cy={8} r={6.5} fill="none" stroke={chrome.soft} strokeWidth={1} />
            <Circle cx={8} cy={8} r={3.4} fill={dress.backdrop} stroke={chrome.soft} strokeWidth={0.8} />
          </Svg>
        </View>
      ) : null}

      {picked ? (
        <View style={styles.banner}>
          <View style={[styles.bannerChip, { backgroundColor: chrome.accent, borderRadius: Math.min(chrome.radius, 6) }]}>
            <Icon name="pick" color={chrome.accentInk} size={14} />
            <LiveText says={`${words.picked} ${item.title}`} maxFontSizeMultiplier={PAINTED} style={[styles.bannerText, { fontFamily: type.strong, color: chrome.accentInk }]}>{words.picked}</LiveText>
          </View>
        </View>
      ) : null}

      <View style={styles.top}>
        <View style={styles.token}>
          {region ? (
            <Svg width={38} height={38} viewBox="0 0 38 38">
              <Path
                d="M5 5h28v28H5z"
                fill={done ? sheet.done : isNext ? sheet.next : 'none'}
                stroke={chrome.ink}
                strokeWidth={1.4}
                strokeDasharray={done || isNext ? undefined : '3 2.4'}
              />
              {done ? <Path d="M11.5 19.5l5 5 10-11" fill="none" stroke={chrome.card} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /> : null}
              {isNext && !done ? <Path d="M6 26 26 6M14 32 32 14" stroke={sheet.nextStripe} strokeWidth={2} opacity={0.5} /> : null}
            </Svg>
          ) : (
            <SvgArt art={art} size={40} />
          )}
        </View>
        <View style={styles.words}>
          <Text
            maxFontSizeMultiplier={PAINTED}
            numberOfLines={2}
            accessibilityRole="header"
            style={[
              styles.title,
              { fontFamily: flap ? type.strong : type.title, color: flap ? chrome.accent : chrome.ink },
              flap && styles.flapTitle,
            ]}>
            {flap ? item.title.toUpperCase() : item.title}
          </Text>
          {item.subtitle ? (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.where, { fontFamily: type.label, color: chrome.soft }]}>
              {item.subtitle}
            </Text>
          ) : null}
          <View style={styles.stateRow}>
            {done ? <Icon name="tick" color={stateInk} size={15} weight={2.6} /> : isNext ? <Icon name="flag" color={stateInk} size={15} /> : null}
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.state, { fontFamily: type.strong, color: stateInk }]}>{state}</Text>
            {when ? (
              <Text maxFontSizeMultiplier={PAINTED} style={[type.hand ? styles.hand : styles.when, { fontFamily: type.hand ?? type.mono, color: chrome.soft }]}>{when}</Text>
            ) : null}
            {rating ? (
              <View style={[styles.score, { borderColor: chrome.ink }]}>
                <Text maxFontSizeMultiplier={PAINTED} style={[styles.scoreText, { fontFamily: type.mono, color: chrome.ink }]}>{rating}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <Knob dress={dress} icon="close" label="Close" onPress={onClose} style={styles.close} />
      </View>

      <View style={styles.actions}>
        <PillButton dress={dress} label="Open" icon="open" onPress={onOpen} grow />
        {!done && !isNext ? <PillButton dress={dress} label={words.makeNext} icon="flag" onPress={onMakeNext} quiet grow /> : null}
        {picked ? <PillButton dress={dress} label={words.again} icon="pick" onPress={onAgain} quiet grow /> : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { padding: 12, gap: 12 },
  matRing: { position: 'absolute', left: 5, top: 5, right: 5, bottom: 5, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', opacity: 0.7 },
  indexRule: { position: 'absolute', left: 0, right: 0, top: 6, height: 1, backgroundColor: '#E0685C', opacity: 0.7 },
  tagHole: { position: 'absolute', left: -5, top: '50%', marginTop: -8 },
  banner: { flexDirection: 'row' },
  bannerChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 4 },
  bannerText: { fontSize: 12, lineHeight: 15, letterSpacing: 0.3 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  token: { width: 44, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  title: { fontSize: 20, lineHeight: 24 },
  flapTitle: { fontSize: 17, lineHeight: 22, letterSpacing: 1 },
  where: { fontSize: 13.5, lineHeight: 18 },
  stateRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 7, rowGap: 2, marginTop: 3 },
  state: { fontSize: 13, lineHeight: 17 },
  when: { fontSize: 12, lineHeight: 17 },
  hand: { fontSize: 18, lineHeight: 19 },
  score: { borderWidth: 1.2, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  scoreText: { fontSize: 11.5, lineHeight: 14 },
  close: { boxShadow: 'none', marginTop: -2, marginRight: -2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
