import { memo, useMemo, type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { FormId, ItemView } from '@/core';
import { BADGES } from '@/core/rewards/catalogue';
import type { Activity } from '@/services/backend/types';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { useObjectFonts } from '@/theme/loading';
import { suggestForm } from '@/forms/catalogue';

import { cardLook } from '../launcher/cardLook';
import { Doodle } from '../launcher/Doodle';
import { fitWords, flapLines, isLight } from '../launcher/format';
import { DRESSED } from '../together/objects/ItemObject';
import { sizeIn, type DressedItemProps } from '../together/objects/shared';
import { colors } from '../tokens';
import { page, tiltOf } from './look';

export const SCRAP = { width: 124, height: 88 } as const;
const W = SCRAP.width;
const H = SCRAP.height;

/** The world a list belongs to: your own copy's form, or a guess by its words. */
export function useFormOf(list: { id: string; title: string; wording: { noun: string } } | null): FormId {
  const own = useStore((state) => (list ? state.lists[list.id]?.formId : undefined));
  if (own) return own;
  return list ? suggestForm(`${list.wording.noun} ${list.title}`) : 'plain';
}

/** One bit of colour from the item, where your own copy of the list has it. */
function useFact(listId: string, itemId: string, key: string): string | undefined {
  return useStore((state) => {
    const value = state.lists[listId]?.items.find((item) => item.id === itemId)?.facts?.[key];
    return typeof value === 'string' ? value : undefined;
  });
}

/**
 * What someone did, as the thing it left behind: a torn stub, a stuck sticker,
 * a mat brought home. Decoration: the caption beside it says it all in words.
 */
export const Scrap = memo(function Scrap({ entry }: { entry: Activity }) {
  return (
    <View
      style={{ width: W, height: H, transform: [{ rotate: `${tiltOf(entry.id, 4)}deg` }] }}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {entry.kind === 'badge' ? <BadgeObject badgeId={entry.badgeId} />
        : entry.kind === 'completed' ? <Finished title={entry.list.title} />
        : entry.kind === 'published' ? <Pinned id={entry.list.id} title={entry.list.title} />
        : <ItemScrap entry={entry} />}
    </View>
  );
});

function ItemScrap({ entry }: { entry: Extract<Activity, { kind: 'ticked' }> }) {
  const { list, item } = entry;
  const form = useFormOf(list);
  const ready = useObjectFonts(form);
  if (!ready) return null;
  const props = { listId: list.id, itemId: item.id, title: item.title };
  switch (form) {
    case 'cinema-tickets': return <Stub title={item.title} />;
    case 'chalkboard-menu': return <Slate title={item.title} />;
    case 'departure-board': return <Flaps {...props} />;
    case 'sticker-album': return <Sticker {...props} />;
    case 'beer-mats': return <Mat {...props} />;
    case 'water-vials': return <Vial {...props} />;
    default: {
      const Dressed = DRESSED[form];
      if (Dressed) return <Left Object={Dressed} form={form} {...props} />;
      return <Cutting id={list.id} listTitle={list.title} noun={list.wording.noun} done={list.wording.done} title={item.title} />;
    }
  }
}

/** The thing itself, small: what your own copy of the list knows of it, or its name alone. */
function Left({ Object, form, listId, itemId, title }: { Object: ComponentType<DressedItemProps>; form: FormId; listId: string; itemId: string; title: string }) {
  const own = useStore((state) => state.lists[listId]?.items.find((item) => item.id === itemId));
  const item = useMemo<ItemView>(() => ({ id: itemId, title, ...own, status: 'done' }), [own, itemId, title]);
  const size = sizeIn(form, SCRAP);
  return <View style={styles.centre}><Object item={item} width={size.width} height={size.height} small /></View>;
}

/** A ticket stub with the torn edge on the left. */
function Stub({ title }: { title: string }) {
  let torn = '';
  for (let y = H - 10; y > 4; y -= 7) torn += `L${y % 2 ? 7 : 3 + (y % 5)} ${y}`;
  const d = `M5 4H${W - 10}A8 8 0 0 0 ${W - 2} 12V${H - 14}A8 8 0 0 0 ${W - 10} ${H - 6}H5${torn}Z`;
  const size = fitWords(title, W - 40, 0.43, 13, 25);
  return (
    <>
      <Svg width={W} height={H + 6} style={styles.art}>
        <Path d={d} fill="#46301C" opacity={0.2} transform="translate(2 4)" />
        <Path d={d} fill="#F2B950" />
        <Path d={`M16 12H${W - 16}M16 ${H - 14}H${W - 16}`} stroke="#A3162A" strokeWidth={1.4} />
      </Svg>
      <View style={[styles.centre, { paddingHorizontal: 18, paddingBottom: 3 }]}>
        <Text style={[styles.stub, { fontSize: size, lineHeight: size * 1.02 }]} numberOfLines={3} allowFontScaling={false}>{title}</Text>
      </View>
    </>
  );
}

/** A little slate with the dish chalked off. */
function Slate({ title }: { title: string }) {
  const size = fitWords(title, W - 34, 0.42, 15, 25);
  return (
    <View style={styles.slate}>
      <View style={styles.slateIn}>
        <Text style={[styles.chalk, { fontSize: size, lineHeight: size * 0.98 }]} numberOfLines={3} allowFontScaling={false}>{title}</Text>
      </View>
      <Svg width={26} height={22} style={{ position: 'absolute', right: 10, bottom: 9 }}>
        <Path d="M4 12Q8 14 10 19Q14 8 23 3" fill="none" stroke="#9BE7C4" strokeWidth={3} strokeLinecap="round" opacity={0.95} />
      </Svg>
    </View>
  );
}

function Flaps({ listId, itemId, title }: { listId: string; itemId: string; title: string }) {
  const name = (useFact(listId, itemId, 'board') ?? title).toUpperCase();
  const { lines: rows, across } = flapLines(name, 2, 7, 12);
  const letter = rows.length > 1 || across > 7 ? { fontSize: Math.min(13, 108 / across), lineHeight: 20 } : null;
  return (
    <View style={styles.board}>
      <View style={styles.sign}>
        <Text style={styles.signText} allowFontScaling={false}>Landed</Text>
        <View style={styles.lamp} />
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 1.5 }}>
          {Array.from({ length: across }, (_, i) => (
            <View key={i} style={[styles.flap, { height: rows.length > 1 ? 23 : 32 }]}>
              <Text style={[styles.flapText, letter, rows.length === 1 && letter && { lineHeight: 26 }]} allowFontScaling={false}>{(row[i] ?? '').trim()}</Text>
              <View style={styles.split} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function Sticker({ listId, itemId, title }: { listId: string; itemId: string; title: string }) {
  const a = useFact(listId, itemId, 'colourA') ?? '#1D4ED8';
  const b = useFact(listId, itemId, 'colourB') ?? '#F3F3F3';
  const name = useFact(listId, itemId, 'short') ?? title;
  const size = fitWords(name, 72, 0.46, 10, 15);
  return (
    <View style={styles.centre}>
      <View style={styles.sticker}>
        <View style={styles.foil}>
          <Svg width={40} height={44} viewBox="0 0 86 100">
            <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill={b} />
            <Path d="M4 4H43V97Q4 80 4 54Z" fill={a} />
            <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill="none" stroke="#1B1B1B" strokeWidth={3.5} />
            <Path d="M-20 90L70 -20" stroke="#FFFFFF" strokeWidth={14} opacity={0.35} />
          </Svg>
        </View>
        <Text style={[styles.stickerText, { fontSize: size }]} numberOfLines={1} allowFontScaling={false}>{name}</Text>
      </View>
    </View>
  );
}

function Mat({ listId, itemId, title }: { listId: string; itemId: string; title: string }) {
  const colour = useFact(listId, itemId, 'colour') ?? '#0B4F3C';
  const name = useFact(listId, itemId, 'short') ?? title;
  const size = fitWords(name, 58, 0.46, 11, 19, 3);
  const ink = isLight(colour) ? '#2A1A10' : '#F6E9C9';
  return (
    <View style={styles.centre}>
      <View style={[styles.mat, { backgroundColor: colour }]}>
        <Svg width={H} height={H} style={styles.art}>
          <Circle cx={H / 2} cy={H / 2} r={H / 2 - 5} fill="none" stroke={ink} strokeWidth={1.6} />
          <Path d={`M${H * 0.78} ${H * 0.02}A30 30 0 1 1 ${H * 0.55} ${H * 0.08}`} fill="none" stroke="#1E0E04" strokeWidth={3} opacity={0.18} />
        </Svg>
        <Text style={[styles.matText, { fontSize: size, lineHeight: size * 1.02, color: ink }]} numberOfLines={3} allowFontScaling={false}>{name}</Text>
      </View>
    </View>
  );
}

function Vial({ listId, itemId, title }: { listId: string; itemId: string; title: string }) {
  const water = useFact(listId, itemId, 'colour') ?? '#2BA6A0';
  const name = useFact(listId, itemId, 'short') ?? title;
  const size = fitWords(name, 64, 0.58, 10, 17, 3);
  return (
    <>
      <Svg width={W} height={H + 4} style={styles.art}>
        <Path d="M12 20V70Q12 86 25 86Q38 86 38 70V20Z" fill="#46301C" opacity={0.16} transform="translate(3 3)" />
        <Path d="M12 20V70Q12 86 25 86Q38 86 38 70V20Z" fill="#EEF5F2" />
        <Path d="M12 38Q25 35 38 38V70Q38 86 25 86Q12 86 12 70Z" fill={water} />
        <Path d="M12 20V70Q12 86 25 86Q38 86 38 70V20M9 19H41" fill="none" stroke="#8FA9AC" strokeWidth={2.4} strokeLinecap="round" />
        <Path d="M16 5H34V17H16Z" fill="#B98B58" />
        <Path d="M17 28V66" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" opacity={0.75} />
        <Path d="M36 22Q46 20 52 30" fill="none" stroke="#8A6B3F" strokeWidth={1.3} />
      </Svg>
      <View style={styles.luggage}>
        <Text style={[styles.vialText, { fontSize: size, lineHeight: size * 1.08 }]} numberOfLines={3} allowFontScaling={false}>{name}</Text>
      </View>
    </>
  );
}

/** Any other list: a strip cut from a page of it, with a pencil tick. */
function Cutting({ id, listTitle, noun, done, title }: { id: string; listTitle: string; noun: string; done: string; title: string }) {
  const look = cardLook({ id, title: listTitle, kind: 'queue', wording: { noun, done, todo: '' } });
  return (
    <View style={[styles.cutting, { backgroundColor: look.stock }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Doodle name={look.doodle} size={24} />
        <Svg width={22} height={20}><Path d="M3 11Q7 13 9 18Q12 7 20 2" fill="none" stroke={colors.tickGreen} strokeWidth={2.8} strokeLinecap="round" /></Svg>
      </View>
      <Text style={styles.cuttingText} numberOfLines={2} allowFontScaling={false}>{title}</Text>
    </View>
  );
}

/** The whole list done: a certificate with a gold seal. */
function Finished({ title }: { title: string }) {
  return (
    <View style={styles.certificate}>
      <View style={styles.certificateLine} />
      <Text style={styles.certificateSmall} allowFontScaling={false}>All of it</Text>
      <Text style={styles.certificateText} numberOfLines={2} allowFontScaling={false}>{title}</Text>
      <Svg width={34} height={40} style={{ position: 'absolute', right: 5, bottom: -7 }}>
        <Path d="M11 20L7 38L16 33L18 39L25 20Z" fill="#C93A3F" />
        <Circle cx={17} cy={15} r={13} fill="#D9A93A" />
        <Circle cx={17} cy={15} r={9.5} fill="none" stroke="#FFF1C2" strokeWidth={1.4} strokeDasharray="2 2" />
        <Path d="M12 15.5Q14 16 15.5 19Q18 13 22.5 10" fill="none" stroke="#5C420C" strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** A list made public: pinned up for anyone to take. */
function Pinned({ id, title }: { id: string; title: string }) {
  const look = cardLook({ id, title, kind: 'queue', wording: { noun: '', done: '', todo: '' } });
  return (
    <View style={[styles.cutting, { backgroundColor: look.stock, paddingTop: 16 }]}>
      <Text style={styles.cuttingText} numberOfLines={3} allowFontScaling={false}>{title}</Text>
      <View style={styles.pinRow}>
        {[0, 1, 2, 3, 4].map((n) => <View key={n} style={styles.tear} />)}
      </View>
      <Svg width={22} height={24} style={{ position: 'absolute', top: -7, left: W / 2 - 14 }}>
        <Circle cx={12} cy={13} r={8} fill="#46301C" opacity={0.25} />
        <Circle cx={10} cy={9} r={8} fill="#C93A3F" />
        <Circle cx={7.5} cy={6.5} r={2.4} fill="#FFFFFF" opacity={0.6} />
      </Svg>
    </View>
  );
}

const PIN_COLOURS = ['#2F5D9B', '#C9552B', '#3F6B4A', '#75243A', '#2B8A8A'];
const badges = new Map(BADGES.map((badge) => [badge.id, badge]));
export const badgeName = (id: string) => badges.get(id)?.name ?? 'a badge';

/** A badge as the thing it is: a pin, a rosette, a ribbon or a stamp. */
export function BadgeObject({ badgeId, width = W, height = H }: { badgeId: string; width?: number; height?: number }) {
  const badge = badges.get(badgeId);
  const name = badge?.name ?? '';
  const tone = PIN_COLOURS[Math.abs(Math.round(tiltOf(badgeId, 50))) % PIN_COLOURS.length];
  const shape = badge?.shape ?? 'enamel-pin';
  const size = fitWords(name, shape === 'rosette' ? 44 : 60, 0.6, 9, 12.5, 3);
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={88} height={88} viewBox="0 0 88 88" style={{ position: 'absolute', overflow: 'visible' }}>
        {shape === 'rosette' ? (
          <>
            <Path d="M30 54L20 90L32 84L40 92L44 56L48 92L56 84L68 90L58 54Z" fill={tone} />
            {Array.from({ length: 14 }, (_, i) => (
              <Circle key={i} cx={44 + Math.cos((i / 14) * 6.283) * 28} cy={38 + Math.sin((i / 14) * 6.283) * 28} r={9} fill={tone} />
            ))}
            <Circle cx={44} cy={38} r={27} fill={colors.card} />
          </>
        ) : shape === 'ribbon' ? (
          <>
            <Path d="M4 26H84L76 44L84 62H4L12 44Z" fill="#46301C" opacity={0.2} transform="translate(2 4)" />
            <Path d="M4 26H84L76 44L84 62H4L12 44Z" fill={tone} />
            <Path d="M10 31H78M10 57H78" stroke="#FFF1C2" strokeWidth={1.2} strokeDasharray="3 3" />
          </>
        ) : shape === 'stamp' ? (
          <>
            <Path d="M6 14H82V74H6Z" fill="none" stroke="#46301C" strokeWidth={7} strokeDasharray="0.1 8.2" strokeLinecap="round" opacity={0.2} transform="translate(2 3)" />
            <Path d="M6 14H82V74H6Z" fill={colors.card} stroke={colors.card} strokeWidth={7} strokeDasharray="0.1 8.2" strokeLinecap="round" />
            <Path d="M10 18H78V70H10Z" fill={tone} />
          </>
        ) : (
          <>
            <Path d="M12 16Q44 4 76 16Q86 44 76 72Q44 84 12 72Q2 44 12 16Z" fill="#46301C" opacity={0.25} transform="translate(2 4)" />
            <Path d="M12 16Q44 4 76 16Q86 44 76 72Q44 84 12 72Q2 44 12 16Z" fill="#D9B45A" />
            <Path d="M15 19Q44 8 73 19Q82 44 73 69Q44 80 15 69Q6 44 15 19Z" fill={tone} />
            <Path d="M18 24Q34 16 52 17" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.5} />
          </>
        )}
      </Svg>
      <Text
        style={[
          styles.badgeText,
          { fontSize: size, lineHeight: size * 1.15, width: shape === 'rosette' ? 46 : 64, color: shape === 'rosette' ? colors.ink : '#FFFDF8' },
          shape === 'rosette' && { marginTop: -12 },
        ]}
        numberOfLines={3}
        allowFontScaling={false}>
        {name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stub: { fontFamily: font.barlow.bold, color: '#2A1A10', textTransform: 'uppercase', textAlign: 'center' },
  slate: { flex: 1, backgroundColor: '#6B4423', borderRadius: 4, padding: 6, boxShadow: `2px 5px 8px ${page.shadow}` },
  slateIn: { flex: 1, backgroundColor: '#25332E', borderRadius: 1, justifyContent: 'center', paddingHorizontal: 8 },
  chalk: { fontFamily: font.caveat.bold, color: '#F4F1E8' },
  board: { flex: 1, backgroundColor: '#0B0B0C', borderRadius: 5, padding: 6, gap: 3, justifyContent: 'space-between', boxShadow: `2px 5px 9px ${page.shadow}` },
  sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFCC00', borderRadius: 2, paddingHorizontal: 6 },
  signText: { fontFamily: font.inter.semibold, fontSize: 11, lineHeight: 17, color: '#0B0B0C' },
  lamp: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#1F7A45' },
  flap: { flex: 1, backgroundColor: '#232328', borderRadius: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flapText: { fontFamily: font.spaceMono.bold, fontSize: 16, lineHeight: 26, color: '#F2F2F2' },
  split: { position: 'absolute', left: 0, right: 0, top: '50%', height: 1, backgroundColor: '#0B0B0C' },
  sticker: { width: 82, height: H, backgroundColor: '#FFFFFF', borderRadius: 5, padding: 4, boxShadow: `2px 5px 8px ${page.shadow}` },
  foil: { flex: 1, borderRadius: 3, backgroundColor: '#DDF0E8', borderTopWidth: 10, borderTopColor: '#FFE3EF', alignItems: 'center', justifyContent: 'center' },
  stickerText: { fontFamily: font.barlow.bold, textTransform: 'uppercase', textAlign: 'center', color: '#1B1B1B', lineHeight: 19 },
  mat: { width: H, height: H, borderRadius: H / 2, alignItems: 'center', justifyContent: 'center', boxShadow: `1px 2px 0px #C9B78F, 3px 6px 9px ${page.shadow}` },
  matText: { width: 62, fontFamily: font.barlow.bold, textTransform: 'uppercase', textAlign: 'center' },
  luggage: { position: 'absolute', left: 46, top: 20, width: 76, minHeight: 46, backgroundColor: '#FFFDF8', borderRadius: 4, borderTopLeftRadius: 14, padding: 6, justifyContent: 'center', transform: [{ rotate: '3deg' }], boxShadow: `1px 3px 5px ${page.shadow}` },
  vialText: { fontFamily: font.fraunces.semiboldItalic, color: '#173B44' },
  cutting: { flex: 1, borderRadius: 2, padding: 9, justifyContent: 'space-between', boxShadow: `2px 5px 8px ${page.shadow}` },
  cuttingText: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 17, letterSpacing: -0.2, color: colors.ink },
  pinRow: { flexDirection: 'row', gap: 3, marginHorizontal: -4, marginBottom: -9 },
  tear: { flex: 1, height: 13, borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(60,40,10,0.22)', borderStyle: 'dashed' },
  certificate: { flex: 1, backgroundColor: '#FFF8E2', padding: 11, boxShadow: `2px 5px 8px ${page.shadow}` },
  certificateLine: { ...StyleSheet.absoluteFill, margin: 5, borderWidth: 1.5, borderColor: '#D9A93A' },
  certificateSmall: { fontFamily: font.mono.medium, fontSize: 10.5, lineHeight: 14, color: '#7A5A14' },
  certificateText: { fontFamily: font.inter.bold, fontSize: 14, lineHeight: 17, letterSpacing: -0.3, color: colors.ink, paddingRight: 12 },
  badgeText: { fontFamily: font.inter.bold, textAlign: 'center', letterSpacing: -0.2 },
});
