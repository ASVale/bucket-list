import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';

import { haptic } from '@/forms/shared/haptics';
import { useIsMember } from '@/state/entitlements';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import { useArchivedCollections } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars/Avatar';
import { spineLook } from '../home/spineLook';
import { MEMBERSHIP } from '../premium/copy';
import { useLarger } from '../shell/larger';
import { colors } from '../tokens';
import { appVersion } from './about/version';
import { LABELS, showDeveloper, type SectionId } from './sections';
import { BRASS, LabelHolder, LabelText, Pull, WOOD, WoodGrain } from './wood';

const VISIBILITY = { private: 'Only you', friends: 'Friends', public: 'Anyone' } as const;

export interface CabinetProps {
  width: number;
  /** The drawer standing open, when its contents are beside the cabinet. */
  open?: SectionId;
  onOpen: (section: SectionId) => void;
}

/**
 * The chest of drawers under the desk. No two drawers are alike: each has in
 * it, hung on it or stuck to it what it is for, and its label says how things
 * stand, so most visits need no drawer opened at all.
 */
export function Cabinet({ width, open, onOpen }: CabinetProps) {
  const { fontScale } = useWindowDimensions();
  const guest = useSession((state) => state.status === 'guest');
  const username = useSession((state) => state.profile?.username);
  const visibility = useSession((state) => state.profile?.profileVisibility ?? 'private');
  const reminding = useSettings((state) => state.reminders.enabled);
  const away = useArchivedCollections().length;
  const member = useIsMember();
  // Side by side while two labels fit; one above the other in large type.
  const single = width / fontScale < 270;
  const pair = [styles.pair, single && styles.single];
  const drawer = (id: SectionId) => ({ id, open: open === id, single, onOpen });

  return (
    <View style={[styles.carcass, { width }]} accessibilityLabel="Settings drawers">
      <WoodGrain />
      <Drawer {...drawer('account')} state={guest ? 'No account' : `@${username ?? 'you'}`} inside={<KeepersCard />} />
      <View style={pair}>
        <Drawer {...drawer('notifications')} half state={reminding ? 'On' : 'Off'} fitting={<HungBell on={reminding} />} />
        <Drawer
          {...drawer('privacy')}
          half
          state={guest ? 'On this device' : VISIBILITY[visibility]}
          fitting={<Lock />}
        />
      </View>
      <Drawer {...drawer('lists')} state={away === 0 ? 'None put away' : `${away} put away`} inside={<ListEdges />} />
      <View style={pair}>
        <Drawer {...drawer('membership')} half state={member ? MEMBERSHIP : 'Free'} fitting={<RibbonPull />} />
        <Drawer {...drawer('about')} half state={`v${appVersion}`} fitting={<MakersPlate />} />
      </View>
      {showDeveloper ? <Drawer {...drawer('developer')} state="Test switches" taped /> : null}
    </View>
  );
}

interface DrawerProps {
  id: SectionId;
  state: string;
  half?: boolean;
  /** The halves are one above the other, each as tall as it needs. */
  single: boolean;
  open: boolean;
  /** What can be seen over the front of a drawer that never quite shuts. */
  inside?: ReactNode;
  /** In place of the ordinary cup handle. */
  fitting?: ReactNode;
  /** Labelled with a strip of masking tape: not part of the furniture. */
  taped?: boolean;
  onOpen: (section: SectionId) => void;
}

function Drawer({ id, state, half = false, single, open, inside, fitting, taped = false, onOpen }: DrawerProps) {
  const reduced = useReducedMotion();
  const { k } = useLarger();
  const out = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    const to = open ? 1 : 0;
    out.set(reduced ? to : withSpring(to, { damping: 16, stiffness: 190 }));
  }, [open, reduced, out]);
  // Pulled out, the front drops and comes forward, and its lining shows above.
  const front = useAnimatedStyle(() => ({ transform: [{ translateY: out.get() * 7 }, { scale: 1 + out.get() * 0.025 }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${LABELS[id]}. ${state}`}
      aria-selected={open}
      aria-current={open ? 'page' : undefined}
      onPress={() => {
        haptic.thud();
        onOpen(id);
      }}
      style={[half && !single ? styles.half : null, open && styles.above]}>
      {({ pressed }) => (
        <View style={styles.slot}>
          {inside ? <View style={[styles.inside, k > 1 ? styles.insideTall : styles.insideUsual]}>{inside}</View> : null}
          <Animated.View style={front}>
            <View
              style={[
                styles.front,
                half ? styles.frontHalf : styles.frontWide,
                taped && styles.frontPlain,
                open && styles.frontOut,
                { transform: [{ translateY: pressed ? 4 : 0 }] },
              ]}>
              <WoodGrain flip={half || taped} />
              {taped ? (
                <View style={styles.tape}>
                  <Text style={styles.tapeText} maxFontSizeMultiplier={PLAIN}>
                    {LABELS[id]}
                  </Text>
                  <Text style={styles.tapeSmall} maxFontSizeMultiplier={PLAIN}>
                    {state}
                  </Text>
                </View>
              ) : (
                <LabelHolder style={open ? styles.holderOpen : undefined}>
                  <LabelText title={LABELS[id]} state={state} />
                </LabelHolder>
              )}
              {taped ? null : (fitting ?? <Pull />)}
            </View>
          </Animated.View>
        </View>
      )}
    </Pressable>
  );
}

// --- What is in, on and hung from them ---------------------------------------

/** The top of whoever's library card this is. */
function KeepersCard() {
  const name = useSession((state) => state.profile?.displayName);
  const guest = useSession((state) => state.status === 'guest');
  const avatarId = useMyAvatar();
  const { k, big, lines } = useLarger();
  return (
    <View style={[styles.keeper, k > 1 ? styles.keeperTall : styles.keeperUsual]}>
      <Avatar id={avatarId} size={42} ring />
      <View style={[styles.keeperWords, big && styles.keeperStack]}>
        <Text style={styles.keeperPrint} maxFontSizeMultiplier={PLAIN}>
          Kept by
        </Text>
        <Text style={[styles.keeperName, !big && styles.keeperBeside]} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>
          {guest || !name ? 'a guest' : name}
        </Text>
      </View>
    </View>
  );
}

/** The spines of the lists, standing in their drawer. */
function ListEdges() {
  const lists = useStore(useShallow((state) => state.order.slice(0, 14).map((id) => state.lists[id])));
  return (
    <View style={styles.edges} aria-hidden>
      {lists.map((list, index) => {
        const { body, band } = spineLook(list);
        return (
          <View
            key={list.id}
            style={[styles.edge, { backgroundColor: body, marginTop: (index * 5) % 9, borderTopColor: band }]}
          />
        );
      })}
    </View>
  );
}

function HungBell({ on }: { on: boolean }) {
  return (
    <Svg width={40} height={34} viewBox="0 0 40 34" aria-hidden>
      <Path d="M20 2V7" stroke="#6B4A1A" strokeWidth={2} strokeLinecap="round" />
      <Path d="M9 26Q12 23 12 16Q12 7 20 7T28 16Q28 23 31 26Z" fill="#3C2814" opacity={0.3} x={1.5} y={2.5} />
      <Path d="M9 26Q12 23 12 16Q12 7 20 7T28 16Q28 23 31 26Z" fill={BRASS.mid} stroke={BRASS.dark} strokeWidth={1} />
      <Path d="M15 21Q15 11 19 10" fill="none" stroke={BRASS.light} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={20} cy={28.5} r={2.8} fill={BRASS.dark} />
      {on ? (
        <Path d="M5 10Q2 15 5 20M35 10Q38 15 35 20" fill="none" stroke="#FFF1C4" strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        // Tied up with a bit of string so that it cannot ring.
        <Path d="M10 20Q20 25 30 20M28 20L34 15M29 21L35 23" fill="none" stroke="#F4EBD6" strokeWidth={2} strokeLinecap="round" />
      )}
    </Svg>
  );
}

function Lock() {
  return (
    <Svg width={40} height={34} viewBox="0 0 40 34" aria-hidden>
      <Path d="M20 3Q29 5 28 15Q27 26 20 32Q13 26 12 15Q11 5 20 3Z" fill="#3C2814" opacity={0.3} x={1.5} y={2} />
      <Path d="M20 3Q29 5 28 15Q27 26 20 32Q13 26 12 15Q11 5 20 3Z" fill={BRASS.mid} stroke={BRASS.dark} strokeWidth={1} />
      <Path d="M20 11A3.4 3.4 0 0 1 22 17L23 23H17L18 17A3.4 3.4 0 0 1 20 11Z" fill="#2B1C08" />
      <Path d="M15 9Q17 6 20 6" fill="none" stroke={BRASS.light} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

function RibbonPull() {
  return (
    <Svg width={56} height={34} viewBox="0 0 56 34" aria-hidden>
      <Path d="M14 6H42V10Q42 18 28 18T14 10Z" fill={BRASS.mid} stroke={BRASS.dark} strokeWidth={0.8} />
      <Path d="M18 8H38" stroke={BRASS.light} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M25 13L21 32L26 28L29 33L31 14Z" fill="#8E1F25" />
      <Path d="M28 13L31 33L35 28L39 31L33 13Z" fill="#C0392F" />
      <Path d="M28 14Q17 5 17 12T28 14Q39 5 39 12T28 14Z" fill="#D8484E" stroke="#8E1F25" strokeWidth={0.8} />
    </Svg>
  );
}

function MakersPlate() {
  return (
    <Svg width={62} height={34} viewBox="0 0 62 34" aria-hidden>
      <Rect x={4} y={7} width={56} height={22} rx={11} fill="#3C2814" opacity={0.3} />
      <Rect x={3} y={5} width={56} height={22} rx={11} fill={BRASS.mid} stroke={BRASS.dark} strokeWidth={1} />
      <Circle cx={10} cy={16} r={1.8} fill={BRASS.dark} />
      <Circle cx={52} cy={16} r={1.8} fill={BRASS.dark} />
      <Path d="M17 12H45M17 16H40M17 20H43" stroke="#6B4A1A" strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  carcass: {
    padding: 10,
    gap: 9,
    borderRadius: 7,
    backgroundColor: WOOD.carcass,
    borderTopWidth: 3,
    borderTopColor: '#B98A52',
    boxShadow: '3px 12px 24px rgba(50,34,10,0.4)',
  },
  pair: { flexDirection: 'row', gap: 9 },
  single: { flexDirection: 'column' },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  above: { zIndex: 2 },
  slot: { flexGrow: 1, backgroundColor: WOOD.dark, borderRadius: 5, boxShadow: 'inset 0px 5px 8px rgba(16,8,0,0.6)' },
  inside: { paddingHorizontal: 14, overflow: 'hidden' },
  insideUsual: { height: 46 },
  // For larger text what is in it says how tall; its foot is still behind the front.
  insideTall: { minHeight: 46 },
  front: {
    flexGrow: 1,
    borderRadius: 5,
    backgroundColor: WOOD.face,
    borderTopWidth: 2,
    borderTopColor: WOOD.edge,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 7,
    boxShadow: '1px 4px 8px rgba(40,24,4,0.4), inset 0px 0px 0px 5px rgba(80,50,16,0.13)',
  },
  frontWide: { minHeight: 88 },
  frontHalf: { minHeight: 104 },
  frontPlain: { minHeight: 58 },
  frontOut: { boxShadow: '2px 12px 18px rgba(30,16,0,0.55), inset 0px 0px 0px 5px rgba(80,50,16,0.13)' },
  holderOpen: { backgroundColor: colors.highlighter },
  tape: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'baseline',
    columnGap: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: '#EFE3BE',
    transform: [{ rotate: '-1.6deg' }],
    boxShadow: '0px 1px 2px rgba(40,24,0,0.35)',
  },
  tapeText: { fontFamily: font.caveat.bold, fontSize: 22, lineHeight: 26, color: '#2A2620' },
  tapeSmall: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 16, color: '#5E4522' },
  keeper: {
    flexDirection: 'row',
    gap: 11,
    alignItems: 'center',
    marginTop: 5,
    marginHorizontal: 6,
    paddingHorizontal: 11,
    paddingBottom: 14,
    backgroundColor: '#F6E8C6',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderTopWidth: 2,
    borderTopColor: '#C0392F',
  },
  keeperUsual: { height: 60 },
  keeperTall: { minHeight: 60, marginBottom: -13 },
  keeperStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  keeperBeside: { flex: 1 },
  keeperWords: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  keeperPrint: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 16, color: '#5E4522' },
  keeperName: { fontFamily: font.caveat.bold, fontSize: 24, lineHeight: 30, color: '#3F2F12' },
  edges: { flexDirection: 'row', gap: 3, paddingTop: 9, height: 60, marginBottom: -14 },
  edge: { flex: 1, borderTopWidth: 6, borderTopLeftRadius: 2, borderTopRightRadius: 2, boxShadow: '1px 0px 2px rgba(0,0,0,0.4)' },
});
