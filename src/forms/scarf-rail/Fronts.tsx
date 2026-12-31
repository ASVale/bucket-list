import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { SheetImage } from '../shared/SheetImage';
import type { Sheet } from '../shared/sheets';
import { useClubhouse } from './clubhouse';
import { CoverArt } from './CoverArt';
import { bandSheet, eyelet, programmeSheet, stringSheet, tagSheet } from './draw/paper';
import { swatchSheet } from './draw/scarves';
import { C } from './palette';
import { Pin } from './Pin';
import type { Look } from './pattern';
import { Plate, Scrawl } from './Plate';
import { FlatScarf } from './Scarf';
import { fitted, nameSize } from './Tag';
import { longDate, season, shortDay, shortGroup } from './wording';

export interface FrontRoom {
  item: ItemView;
  width: number;
  height: number;
  onClose(): void;
  onOpen(): void;
}

/** How deep the scarf across the top of a programme is. */
export const scarfDepth = (height: number) => (height < 540 ? 62 : 84);

/** What a scarf comes off the rail with: itself, opened right out, and the programme you brought home. */
export function Programme({ item, width, height, onClose, onOpen, onTakeDown }: FrontRoom & { onTakeDown(): void }) {
  const { m, words, lookOf, hookOf, badgeOf } = useClubhouse();
  const by = m.grown;
  const look = lookOf(item);
  const badge = badgeOf(item);
  const art = useArtwork(item);
  const reduced = useReducedMotion();
  const short = height < 540 * by;
  const scarfW = scarfDepth(height);
  const open = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) open.set(withDelay(230, withTiming(1, { duration: 560, easing: Easing.out(Easing.back(1.25)) })));
  }, [open, reduced]);
  // Folded in four when it comes off the hook: out it goes from the middle, both ways.
  const end = Math.round(scarfW * 0.62);
  const lean = useAnimatedStyle(() => ({ transform: [{ rotate: `${-1.6 - (1 - open.value) * 6}deg` }] }));
  const middle = useAnimatedStyle(() => {
    const half = Math.max(0, (width / 2 - end) * open.value);
    return { left: width / 2 - half, width: half * 2 };
  });
  const steady = useAnimatedStyle(() => ({ left: Math.max(0, (width / 2 - end) * open.value) - width / 2 }));
  const leftEnd = useAnimatedStyle(() => ({ transform: [{ translateX: (width / 2 - end) * (1 - open.value) }] }));
  const rightEnd = useAnimatedStyle(() => ({ transform: [{ translateX: -(width / 2 - end) * (1 - open.value) }] }));

  const scarf = <FlatScarf look={look} length={width} w={scarfW} sag={0} first />;

  const paperTop = Math.round(scarfW * 0.6);
  const [paperW, paperH] = [width - 24, height - paperTop];
  const inside = paperW - 40;
  const top = scarfW - paperTop + 16;
  // Large, the season and the number go under what sort of programme it is.
  const split = by > 1 && inside < 290;
  const most = nameSize(item.title, inside - 16, (short ? 28 : 36) * by) * 0.98;
  const size = by > 1 ? fitted(item.title, inside - 14, most, 2, 0.47, 18) : most;
  const lines = item.title.length * size * 0.45 > inside - 14 ? 2 : 1;
  const band = Math.round(lines * size * 1.2 + 14);
  const bandTop = top + Math.round((split ? 41 : 26) * by);
  // Two things to press on a line, if they go.
  const stacked = by > 1 && inside < 290;
  const buttons = Math.round(58 + 46 * by) + (stacked ? 44 : 0);
  const visits = item.visits ?? [];
  const facts = Math.round((46 + (item.note ? (short ? 26 : 50) : 0) + (visits.length ? 20 : 0)) * by);
  const pictureTop = bandTop + band + Math.round(44 * by);
  const pictureH = Math.min(inside * 0.72, paperH - pictureTop - facts - buttons - 8);
  // Large on a small phone there is no room for a picture, and the words have what there was.
  const wordy = by > 1 && pictureH <= 48;
  return (
    <View style={{ width, height }}>
      <View style={{ position: 'absolute', left: 12, top: paperTop, width: paperW, height: paperH }}>
        <SheetImage sheet={programmeSheet(paperW, paperH)} first />
        <View style={{ position: 'absolute', left: 0, top: bandTop }}><SheetImage sheet={bandSheet(paperW, band, look)} first /></View>
        <View style={[styles.across, split && { flexWrap: 'wrap' }, { top, left: 20, right: 20 }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.mast, split && styles.whole]}>{words.masthead}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.mast}>{words.home ? season(item.doneAt) : ''}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.issue}>{`No. ${hookOf(item)}`}</Text>
        </View>
        <View style={[styles.band, { top: bandTop, height: band }]}>
          <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.title, { color: look.ink, fontSize: size, lineHeight: size * 1.2 }]}>{item.title}</Text>
        </View>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.ground, { top: bandTop + band + 12 }]}>
          {[item.subtitle, item.group && split ? shortGroup(item.group) : item.group].filter(Boolean).join('  ·  ')}
        </Text>
        {pictureH > 48 ? (
          <View style={{ position: 'absolute', left: 20, top: pictureTop, width: inside, height: pictureH }}>
            {art && art !== 'waiting' ? (
              <View style={styles.photo}>
                <Art art={art} width={inside} height={pictureH} />
                <View style={[StyleSheet.absoluteFill, { backgroundColor: look.a, opacity: 0.08 }]} />
                <View style={[StyleSheet.absoluteFill, styles.keyline]} />
              </View>
            ) : art === 'waiting' ? null : words.home ? (
              <CoverArt look={look} w={inside} h={pictureH} />
            ) : (
              <SheetImage sheet={swatchSheet(look, Math.round(inside), Math.round(pictureH))} />
            )}
            {badge ? <View style={styles.pinned}><Pin item={item} url={badge.url} size={Math.round(Math.min(68, pictureH * 0.36))} /></View> : null}
          </View>
        ) : null}
        <View style={{ position: 'absolute', left: 20, right: 20, top: wordy ? pictureTop - 8 : pictureTop + Math.max(0, pictureH) + 6 }}>
          <View style={styles.result}>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={wordy ? 3 : 2} style={styles.when}>{longDate(item.doneAt) || words.hangBack}</Text>
            {item.score === undefined ? null : (
              <Text maxFontSizeMultiplier={PAINTED} style={styles.score}>{item.score.toFixed(1)}<Text style={styles.ten}>/10</Text></Text>
            )}
          </View>
          {item.note ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={short && !wordy ? 1 : 2} style={styles.note}>{item.note}</Text> : null}
          {visits.length ? (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={by > 1} style={styles.visits}>
              {`${visits.length + 1} times now, last on ${longDate(visits.at(-1)?.at).replace(/^\w+ /, '')}`}
            </Text>
          ) : null}
        </View>
        <View style={styles.foot}>
          <Plate label={words.hangBack} tone="green" w={inside} h={46} onPress={onClose} />
          <View style={[styles.scrawls, stacked && styles.wraps]}>
            <Scrawl label="Open its card" spoken={`Open the card for ${item.title}`} onPress={onOpen} />
            <Scrawl label={inside < 250 * by ? 'Take it down' : words.takeDown} spoken={`${words.takeDown}: ${item.title}`} onPress={onTakeDown} colour="#8E2333" />
          </View>
        </View>
      </View>
      <Animated.View pointerEvents="none" style={[{ width, height: scarfW }, lean]}>
        <Animated.View style={[styles.window, middle]}>
          <Animated.View style={[{ position: 'absolute', top: SPILL }, steady]}>{scarf}</Animated.View>
        </Animated.View>
        <Animated.View style={[styles.window, { left: -SPILL, width: end + SPILL }, leftEnd]}>
          <View style={{ position: 'absolute', left: SPILL, top: SPILL }}>{scarf}</View>
        </Animated.View>
        <Animated.View style={[styles.window, { left: width - end, width: end + SPILL }, rightEnd]}>
          <View style={{ position: 'absolute', left: end - width, top: SPILL }}>{scarf}</View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Big tags are dear to paint, so there is one of each card: painted before it is wanted, and written on when it is. */
export const bigTagSheet = (yellow: boolean, w: number, h: number) => tagSheet(yellow ? 'yellow' : 'manila', w, h, yellow ? 1 : 0);

/** What of a big tag is its own: the snip of wool, and the string it hung by. */
export function tagTrimmings(look: Look, w: number, h: number): Sheet[] {
  return [swatchSheet(look, w - 44, h < 470 ? 22 : 34), stringSheet(look, Math.round(eyelet(w) + 26), 2.6)];
}

/** A tag off its hook: who, where, and what you mean to do about it. */
export function BigTag({ item, width, height, isNext, listed, onClose, onOpen, onWent, onNext, onList }: FrontRoom & {
  isNext: boolean;
  /** On the shortlist or not; null on a list that does not keep one apart. */
  listed: boolean | null;
  onWent(): void;
  onNext(): void;
  onList(): void;
}) {
  const { m, words, lookOf, hookOf, badgeOf } = useClubhouse();
  const by = m.grown;
  const look = lookOf(item);
  const badge = badgeOf(item);
  const inside = width - 44;
  const short = height < 470;
  const most = nameSize(item.title, inside, (short ? 34 : 44) * by);
  const size = by > 1 ? fitted(item.title, inside, most, 2, 0.5, 18) : most;
  const hole = eyelet(width);
  const loop = Math.round(hole + 26);
  const lines: [string, string][] = [
    ['Where', item.subtitle ?? ''], [words.home ? 'Division' : 'Rail', item.group ?? ''], ['When', shortDay(item.dueOn)],
  ];
  return (
    <View style={{ width, height }}>
      <SheetImage sheet={bigTagSheet(isNext || listed || listed === null, width, height)} first />
      <View pointerEvents="none" style={{ position: 'absolute', left: width / 2 - 11, top: hole - loop }}>
        <SheetImage sheet={stringSheet(look, loop, 2.6)} />
      </View>
      <View style={[styles.tag, { paddingTop: hole * 2 + 8 }]}>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.hook}>{`Hook No. ${hookOf(item)}`}</Text>
        <Text allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5} style={[styles.club, { fontSize: size, lineHeight: size * 1.02 }]}>{item.title}</Text>
        {/* A snip of the wool it will be knitted in, stapled on. */}
        <View style={{ width: inside, height: short ? 22 : 34, marginTop: badge ? 22 : 9, marginBottom: badge ? 18 : 6 }}>
          <SheetImage sheet={swatchSheet(look, inside, short ? 22 : 34)} />
          <View style={[styles.staple, { left: 12, top: 7 }]} />
          <View style={[styles.staple, { left: inside - 24, top: 9, transform: [{ rotate: '-9deg' }] }]} />
          {/* The club's own badge, pinned to it. */}
          {badge ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: inside / 2 - (short ? 28 : 41), top: short ? -17 : -24 }}>
              <Pin item={item} url={badge.url} size={short ? 56 : 82} />
            </View>
          ) : null}
        </View>
        {lines.filter(([, value]) => value).map(([name, value]) => {
          const two = by > 1 && value.length * 22 * by * 0.29 > inside - 62 * by;
          return (
            <View key={name} style={[styles.line, { width: inside, height: (two ? 56 : 31) * by }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.field, { width: 62 * by }]}>{name}</Text>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={two ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.written}>{value}</Text>
            </View>
          );
        })}
        <View style={styles.spare}>{badge ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.credit}>{badge.credit}</Text> : null}</View>
        <Plate label={words.went} spoken={`${words.went}: ${item.title}`} tone="green" w={inside} h={50} size={21} onPress={onWent} />
        {isNext ? (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.already}>{words.isNext}</Text>
        ) : (
          <Plate label={words.makeNext} tone="claret" w={inside} h={46} size={16} onPress={onNext} style={{ marginTop: 9 }} />
        )}
        <View style={[styles.scrawls, by > 1 && inside < 290 && styles.wraps]}>
          {listed === null ? (
            <Scrawl label={words.putTagBack} onPress={onClose} colour={C.manilaInk} />
          ) : (
            <Scrawl label={listed ? 'Off the shortlist' : 'Shortlist it'} spoken={listed ? words.remove : words.add} onPress={onList} colour={C.manilaInk} />
          )}
          <Scrawl label="Open its card" spoken={`Open the card for ${item.title}`} onPress={onOpen} />
        </View>
      </View>
    </View>
  );
}

/** Room round a scarf for its shadow and its fluff. */
const SPILL = 14;

const styles = StyleSheet.create({
  window: { position: 'absolute', top: -SPILL, bottom: -SPILL, overflow: 'hidden' },
  across: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  mast: { fontFamily: font.barlow.bold, fontSize: 12, lineHeight: 15, letterSpacing: 1.3, textTransform: 'uppercase', color: C.inkSoft },
  issue: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 15, color: C.inkSoft },
  band: { position: 'absolute', left: 14, right: 14, justifyContent: 'center' },
  title: { fontFamily: font.anton.regular, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.8 },
  ground: { position: 'absolute', left: 16, right: 16, textAlign: 'center', fontFamily: font.barlow.semibold, fontSize: 17, lineHeight: 22, letterSpacing: 0.3, color: C.ink },
  photo: { flex: 1, overflow: 'hidden' },
  pinned: { position: 'absolute', left: 9, bottom: 9 },
  keyline: { borderWidth: 1.2, borderColor: 'rgba(20,14,8,0.75)' },
  result: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 40 },
  when: { flex: 1, fontFamily: font.barlow.semibold, fontSize: 17, lineHeight: 20, color: C.ink },
  score: { fontFamily: font.anton.regular, fontSize: 31, lineHeight: 40, color: C.claretInk },
  ten: { fontFamily: font.barlow.semibold, fontSize: 14, color: C.inkSoft },
  note: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 23, color: C.biro, paddingRight: 5 },
  visits: { fontFamily: font.barlow.medium, fontSize: 14, lineHeight: 19, color: C.inkSoft },
  foot: { position: 'absolute', left: 20, right: 20, bottom: 2 },
  scrawls: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginTop: 5 },
  wraps: { flexWrap: 'wrap', justifyContent: 'center', columnGap: 26 },
  whole: { width: '100%' },
  spare: { flex: 1, justifyContent: 'center' },
  credit: { fontFamily: font.barlow.medium, fontSize: 11, lineHeight: 13, color: C.manilaSoft },
  tag: { flex: 1, alignItems: 'center', paddingHorizontal: 22, paddingBottom: 6 },
  hook: { fontFamily: font.mono.medium, fontSize: 11.5, letterSpacing: 0.4, color: C.manilaSoft, marginBottom: 2 },
  club: { fontFamily: font.barlow.bold, textAlign: 'center', textTransform: 'uppercase', color: C.manilaInk, letterSpacing: 0.4 },
  staple: { position: 'absolute', width: 12, height: 1.6, borderRadius: 1, backgroundColor: '#C9CCC8', boxShadow: '0px 1px 1px rgba(20,10,0,0.7)' },
  line: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: 'rgba(63,48,24,0.5)', borderStyle: 'dotted' },
  field: { fontFamily: font.barlow.semibold, fontSize: 12.5, lineHeight: 20, letterSpacing: 0.9, textTransform: 'uppercase', color: C.manilaSoft },
  written: { flex: 1, fontFamily: font.caveat.bold, fontSize: 22, lineHeight: 27, color: C.biro, paddingRight: 4 },
  already: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 26, color: '#8E2333', marginTop: 12, marginBottom: 4 },
});
