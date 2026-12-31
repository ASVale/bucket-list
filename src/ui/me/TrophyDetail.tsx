import { useRouter, type Href } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  avatarById, awardById, AVATARS, badgeById, badgeName, isThankYou, LEVELS, TITLES, titleById,
  type Award as AwardEntry, type AwardProgress, type Badge as BadgeEntry, type BadgeProgress, type UnlockRule,
} from '@/core/rewards';
import type { BackendError } from '@/services/backend/types';
import { useMyAvatar, useMyTitle } from '@/state/myLook';
import { useRewards } from '@/state/rewards';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { Avatar } from '../avatars';
import { Award, Badge, LevelObject, MATERIAL_NAME, materialOf } from '../rewards/art';
import { NameTape } from '../rewards/NameTape';
import { Ruler } from '../rewards/Ruler';
import { FELT } from '../rewards/Tray';
import { useWear, type Wearable } from '../rewards/wear';
import { longDate, progressText, trophyPath } from '../rewards/words';
import { PencilButton } from '../sketch/buttons';
import { PencilTick, ProblemLine } from '../social/bits';
import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';
import { sage } from './look';
import { sourceOf } from './source';

const FORMAL = [font.fraunces.semiboldItalic, font.fraunces.bold] as const;

/** One thing from the cabinet, close to. */
export function TrophyDetail({ id, width, onLevel }: { id: string; width: number; onLevel: (n: number) => void }) {
  const badge = useRewards((state) => state.badges.find((one) => one.id === id));
  const award = useRewards((state) => state.awards.find((one) => one.id === id));
  const entry = badgeById(id);
  const awardEntry = awardById(id);
  if (entry && badge && !(entry.hidden && badge.tier === 0)) return <BadgeDetail badge={entry} progress={badge} width={width} />;
  if (awardEntry && award) return <AwardDetail award={awardEntry} progress={award} width={width} />;
  const level = /^level-(\d+)$/.exec(id);
  if (level && LEVELS[Number(level[1]) - 1]) return <LevelDetail n={Number(level[1])} width={width} onLevel={onLevel} />;
  // An address with a surprise's own name in it is answered no differently.
  return <Surprise width={width} />;
}

function Case({ felt, width, children }: { felt: string; width: number; children: ReactNode }) {
  return (
    <View style={[styles.case, { width: Math.min(width, 330) }]}>
      <View style={[styles.felt, { backgroundColor: felt }]}>{children}</View>
    </View>
  );
}

function BadgeDetail({ badge, progress, width }: { badge: BadgeEntry; progress: BadgeProgress; width: number }) {
  const router = useRouter();
  const { tier, tiers, value } = progress;
  const [looking, setLooking] = useState(Math.max(1, tier));
  const shown = tiers[looking - 1] ?? tiers[0];
  const latest = tiers[tier - 1];
  const from = useMemo(() => (tier > 0 ? sourceOf(badge.id, latest?.earnedAt) : []), [badge.id, tier, latest?.earnedAt]);
  const next = tiers.find((one) => !one.earned);
  const { big } = useLarger();
  return (
    <View style={styles.all}>
      <Case felt={FELT[badge.family]} width={width}>
        <Badge id={badge.id} tier={shown.tier} size={200} state={shown.earned ? 'earned' : 'blind'} />
      </Case>
      <Text style={styles.name} accessibilityRole="header">{badge.name}</Text>
      <Text style={styles.how}>{shown.how}</Text>
      {badge.hidden ? <Text style={styles.small}>This one was a surprise.</Text> : null}

      <View style={styles.tiers} accessibilityRole="tablist" accessibilityLabel="Each version of it">
        {tiers.map((one) => {
          const on = one.tier === shown.tier;
          const current = one === next;
          return (
            <Pressable
              key={one.tier}
              accessibilityRole="tab"
              aria-selected={on}
              accessibilityLabel={`${badgeName(badge, one.tier)}, in ${MATERIAL_NAME[materialOf(one.rarity)]}. ${one.how} ${one.earned ? `Earned${one.earnedAt ? ` ${longDate(one.earnedAt)}` : ''}` : progressText(badge.measure, value, one.goal)}`}
              onPress={() => setLooking(one.tier)}
              style={[styles.tier, on && styles.tierOn, big && styles.tierTall]}>
              <Badge id={badge.id} tier={one.tier} size={58} state={one.earned ? 'earned' : 'blind'} />
              <View style={big ? styles.tierUnder : styles.tierText}>
                <Text style={styles.tierHow}>{one.how}</Text>
                {one.earned ? (
                  <View style={styles.earned}>
                    <PencilTick size={16} />
                    <Text style={styles.date}>{one.earnedAt ? longDate(one.earnedAt) : 'Earned'}</Text>
                  </View>
                ) : (
                  <>
                    {current && one.goal > 1 && !isThankYou(badge.measure) ? <View style={styles.ruler}><Ruler value={value} goal={one.goal} /></View> : null}
                    <Text style={styles.date}>{progressText(badge.measure, value, one.goal)}</Text>
                  </>
                )}
              </View>
              {tiers.length > 1 ? <Text style={[styles.label, big && styles.labelCorner]}>{one.label}</Text> : null}
            </Pressable>
          );
        })}
      </View>

      {from.length > 0 ? (
        <View style={styles.part}>
          <Text style={styles.partTitle}>{from[0].item ? 'The one that did it' : 'Where it came from'}</Text>
          {from.map((source) => (
            <Pressable
              key={source.collectionId}
              accessibilityRole="link"
              accessibilityLabel={source.item ? `${source.item}, from ${source.list}` : `${source.list}, ${source.done} done`}
              onPress={() => router.push(`/list/${source.collectionId}` as Href)}
              style={({ pressed }) => [styles.source, { opacity: pressed ? 0.6 : 1 }]}>
              <View style={styles.sourceText}>
                <Text style={styles.sourceTitle}>{source.item ?? source.list}</Text>
                <Text style={styles.small}>{source.item ? `from ${source.list}` : `${source.done} done`}</Text>
              </View>
              <Chevron />
            </Pressable>
          ))}
        </View>
      ) : null}
      <ComesWith match={(rule) => rule.by === 'badge' && rule.badgeId === badge.id} />
    </View>
  );
}

function AwardDetail({ award, progress, width }: { award: AwardEntry; progress: AwardProgress; width: number }) {
  const ready = useFontsReady(FORMAL);
  const name = useSession((state) => state.profile?.displayName?.trim());
  const { earned, earnedAt, value, goal } = progress;
  const serif = (face: string) => (ready ? face : font.inter.semibold);
  return (
    <View style={styles.all}>
      <Case felt={FELT.awards} width={width}>
        <Award id={award.id} size={224} state={earned ? 'earned' : 'blind'} />
      </Case>
      {earned ? (
        <View style={styles.certificate}>
          <View style={styles.border} />
          <View style={styles.borderInner} />
          <Text style={[styles.certName, { fontFamily: serif(FORMAL[1]) }]} accessibilityRole="header">{award.name}</Text>
          <Text style={styles.certFor}>awarded to</Text>
          <Text style={styles.certWho}>{name || 'the keeper of these lists'}</Text>
          <Text style={[styles.citation, { fontFamily: serif(FORMAL[0]) }]}>{award.citation}</Text>
          <View style={styles.certFoot}>
            <Text style={styles.certDate}>{earnedAt ? longDate(earnedAt) : 'Some time ago'}</Text>
            <Svg width={54} height={64} viewBox="0 0 54 64">
              <Path d="M17 36L10 62L20 56L26 64L28 38ZM37 36L44 62L34 56L28 64L26 38Z" fill="#8E1F2B" />
              <Path d="M27 2Q34 3 38 7Q46 9 47 16Q52 22 49 29Q48 38 40 41Q33 47 25 45Q16 45 11 39Q4 34 5 26Q3 18 9 12Q14 4 27 2Z" fill="#B4303B" />
              <Path d="M27 11A12.5 12.5 0 1 0 27.1 11M20 24L25 29L35 18" fill="none" stroke="#7E1B27" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
          <Text style={styles.certSmall}>{award.how}</Text>
        </View>
      ) : (
        <>
          <Text style={styles.name} accessibilityRole="header">{award.name}</Text>
          <Text style={styles.how}>{award.how}</Text>
          {goal > 1 && !isThankYou(award.measure) ? <View style={styles.bigRuler}><Ruler value={value} goal={goal} /></View> : null}
          <Text style={styles.progress}>{progressText(award.measure, value, goal)}</Text>
        </>
      )}
      <ComesWith match={(rule) => rule.by === 'award' && rule.awardId === award.id} />
    </View>
  );
}

function LevelDetail({ n, width, onLevel }: { n: number; width: number; onLevel: (n: number) => void }) {
  const now = useRewards((state) => state.level);
  const points = useRewards((state) => state.points);
  const level = LEVELS[n - 1];
  const reached = n <= now.level;
  const next = n === now.level + 1;
  const go = (to: number) => () => onLevel(to);
  return (
    <View style={styles.all}>
      <Case felt={FELT.levels} width={width}>
        <View style={styles.levelMat}>
          <LevelObject level={n} size={190} inked={reached ? 1 : next ? Math.min(0.96, now.fraction) : 0} />
        </View>
      </Case>
      <Text style={styles.name} accessibilityRole="header">{level.name}</Text>
      <Text style={styles.how}>{reached ? level.line : next ? 'Being inked in as you go.' : 'Further along.'}</Text>
      <Text style={styles.progress}>
        {`No. ${n} of ${LEVELS.length}. `}
        {level.points === 0 ? 'Everybody starts here.' : reached ? `Reached at ${level.points.toLocaleString('en-GB')} points.` : `${(level.points - points).toLocaleString('en-GB')} points to go.`}
      </Text>
      <View style={styles.steps}>
        {n > 1 ? <PencilButton label="The one before" onPress={go(n - 1)} style={styles.step} /> : null}
        {n < LEVELS.length ? <PencilButton label="The one after" onPress={go(n + 1)} style={styles.step} /> : null}
      </View>
      <ComesWith match={(rule) => rule.by === 'level' && rule.level === n} />
    </View>
  );
}

function Surprise({ width }: { width: number }) {
  const left = useRewards((state) => state.badges.filter(({ id, tier }) => tier === 0 && badgeById(id)?.hidden).length);
  return (
    <View style={styles.all}>
      <Case felt={FELT.calendar} width={width}>
        <Badge id="surprise" tier={1} size={210} state="sealed" />
      </Case>
      <Text style={styles.name} accessibilityRole="header">A surprise</Text>
      <Text style={styles.how}>
        {left > 0
          ? 'It opens by itself when you do whatever it is for. It isn’t something to go looking for.'
          : 'You have opened every one of these.'}
      </Text>
      {left > 1 ? <Text style={styles.progress}>{left} of them are still sealed.</Text> : null}
    </View>
  );
}

/** Titles and avatars that come with it, ready to put on once they are earned. */
function ComesWith({ match }: { match: (rule: UnlockRule) => boolean }) {
  const things: Wearable[] = [
    ...TITLES.filter(({ rule }) => match(rule)).map(({ id }) => ({ kind: 'title' as const, id })),
    ...AVATARS.filter(({ rule }) => match(rule)).map(({ id }) => ({ kind: 'avatar' as const, id })),
  ];
  const titles = useRewards((state) => state.titles);
  const avatars = useRewards((state) => state.avatars);
  const wornTitle = useMyTitle();
  const wornAvatar = useMyAvatar();
  const wear = useWear();
  const [problem, setProblem] = useState<BackendError | null>(null);
  if (things.length === 0) return null;
  return (
    <View style={styles.part}>
      <Text style={styles.partTitle}>Comes with it</Text>
      {things.map((thing) => {
        const { kind, id } = thing;
        const mine = (kind === 'title' ? titles : avatars).includes(id);
        const on = id === (kind === 'title' ? wornTitle : wornAvatar);
        const rule = (kind === 'title' ? titleById(id) : avatarById(id))?.rule;
        const name = (kind === 'title' ? titleById(id) : avatarById(id))?.name ?? '';
        return (
          <View key={id} style={styles.wear}>
            <View style={styles.wearThing}>
              {kind === 'title' ? (
                <NameTape id={id} size={16} />
              ) : (
                <View style={styles.wearAvatar}>
                  <Avatar id={id} size={56} ring locked={!mine} />
                  <Text style={styles.wearName}>{mine ? name : 'An avatar'}</Text>
                </View>
              )}
              {!mine && rule?.by === 'badge' && rule.tier > 1 ? <Text style={styles.small}>with version {badgeById(rule.badgeId)?.tiers[rule.tier - 1].label}</Text> : null}
            </View>
            {on ? (
              <Text style={styles.on}>{kind === 'title' ? 'Your title now' : 'Your avatar now'}</Text>
            ) : mine ? (
              <PencilButton label="Wear it" accessibilityLabel={`Wear ${name}`} onPress={async () => setProblem(await wear(thing))} style={styles.wearButton} />
            ) : null}
          </View>
        );
      })}
      <ProblemLine error={problem} />
    </View>
  );
}

function Chevron() {
  return (
    <Svg width={14} height={18}><Path d="M4 3L11 9L4 15.4" fill="none" stroke={sage.pencil} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
  );
}

export const detailPath = (id: string) => trophyPath(id) as Href;

const styles = StyleSheet.create({
  all: { alignItems: 'center' },
  case: { backgroundColor: '#9A6A3C', borderRadius: 10, padding: 11, borderWidth: 1, borderColor: '#C4935F', borderBottomWidth: 5, borderBottomColor: '#6B4423', boxShadow: '3px 9px 18px rgba(40,34,16,0.32)' },
  felt: { minHeight: 256, borderRadius: 2, alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0px 8px 14px rgba(0,0,0,0.42)' },
  levelMat: { backgroundColor: '#F3ECD9', padding: 14, borderRadius: 2, boxShadow: '1px 3px 7px rgba(0,0,0,0.4)' },
  name: { fontFamily: font.inter.bold, fontSize: 27, lineHeight: 33, letterSpacing: -0.7, color: colors.ink, textAlign: 'center', marginTop: space.xl },
  how: { fontFamily: font.inter.regular, fontSize: 17, lineHeight: 24, color: colors.ink, textAlign: 'center', marginTop: 4, maxWidth: 380 },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: sage.pencil },
  progress: { fontFamily: font.mono.medium, fontSize: 13.5, lineHeight: 20, color: sage.pencil, textAlign: 'center', marginTop: space.md },
  bigRuler: { alignSelf: 'stretch', marginTop: space.xl },
  tiers: { alignSelf: 'stretch', gap: space.sm, marginTop: space.xl },
  tier: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: 'rgba(255,253,248,0.55)', borderRadius: 3 },
  tierOn: { backgroundColor: colors.card, boxShadow: `1px 4px 9px ${sage.shadow}` },
  // Larger: the words go under the badge, and which version it is stays in the corner.
  tierTall: { flexDirection: 'column', alignItems: 'flex-start' },
  tierUnder: { alignSelf: 'stretch' },
  labelCorner: { position: 'absolute', top: space.md, right: space.md },
  tierText: { flex: 1, minWidth: 0 },
  tierHow: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  date: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: '#5E594F' },
  ruler: { marginTop: 12, marginBottom: 5 },
  label: { alignSelf: 'flex-start', fontFamily: font.mono.bold, fontSize: 13, lineHeight: 18, color: '#5E594F' },
  part: { alignSelf: 'stretch', marginTop: space.xl },
  partTitle: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, marginBottom: space.xs },
  source: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: minTouch, borderBottomWidth: 1, borderBottomColor: sage.rule, paddingVertical: 8 },
  sourceText: { flex: 1, minWidth: 0 },
  sourceTitle: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  certificate: { alignSelf: 'stretch', maxWidth: 440, backgroundColor: '#FFF9EA', marginTop: space.xl, paddingHorizontal: 32, paddingTop: 34, paddingBottom: 26, alignItems: 'center', boxShadow: `2px 7px 16px ${sage.shadow}` },
  border: { position: 'absolute', left: 9, right: 9, top: 9, bottom: 9, borderWidth: 3, borderColor: '#B98A2F' },
  borderInner: { position: 'absolute', left: 15, right: 15, top: 15, bottom: 15, borderWidth: 1, borderColor: '#B98A2F' },
  certName: { fontSize: 28, lineHeight: 35, color: '#2B2115', textAlign: 'center' },
  certFor: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: '#7A5A1E', marginTop: space.md },
  certWho: { alignSelf: 'stretch', fontFamily: font.caveat.bold, fontSize: 34, lineHeight: 42, color: '#1F3F7A', textAlign: 'center', borderBottomWidth: 1, borderBottomColor: '#D8BF83' },
  citation: { fontSize: 18, lineHeight: 26, color: '#2B2115', textAlign: 'center', marginTop: space.lg },
  certFoot: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg },
  certDate: { flexShrink: 1, fontFamily: font.caveat.semibold, fontSize: 23, lineHeight: 30, color: '#1F3F7A' },
  certSmall: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: '#7A5A1E', textAlign: 'center', marginTop: space.sm },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  step: { minHeight: minTouch, paddingVertical: 8 },
  wear: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: 60, paddingVertical: 6 },
  wearThing: { flexShrink: 1 },
  wearAvatar: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  wearName: { flexShrink: 1, fontFamily: font.inter.medium, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  wearButton: { minHeight: minTouch, paddingVertical: 8 },
  on: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: sage.pencil },
});
