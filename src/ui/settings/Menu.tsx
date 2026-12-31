import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { useIsMember } from '@/state/entitlements';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { useSettings } from '@/state/settings';
import { useArchivedCollections } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars/Avatar';
import { sage } from '../me/look';
import { MEMBERSHIP } from '../premium/copy';
import { useLarger } from '../shell/larger';
import { colors, space } from '../tokens';
import { appVersion } from './about/version';
import { LABELS, showDeveloper, type SectionId } from './sections';

const VISIBILITY = { private: 'Only you', friends: 'Friends', public: 'Anyone' } as const;

export interface MenuProps {
  width: number;
  /** The section showing beside the menu, if there is one. */
  open?: SectionId;
  onOpen: (section: SectionId) => void;
}

/**
 * The parts of settings. Each says how things stand, so most visits need none
 * of them opened at all.
 */
export function Menu({ width, open, onOpen }: MenuProps) {
  const guest = useSession((state) => state.status === 'guest');
  const visibility = useSession((state) => state.profile?.profileVisibility ?? 'private');
  const reminding = useSettings((state) => state.reminders.enabled);
  const archived = useArchivedCollections().length;
  const member = useIsMember();
  const row = (id: SectionId, state: string, colour: string, icon: ReactNode) => (
    <Row id={id} state={state} colour={colour} icon={icon} open={open === id} beside={open !== undefined} onOpen={onOpen} />
  );
  return (
    <View style={{ width }} accessibilityLabel="Settings">
      <You open={open === 'account'} onOpen={onOpen} />
      <View style={styles.rows}>
        {row('notifications', reminding ? 'On' : 'Off', '#F5DC86', <BellIcon on={reminding} />)}
        {row('privacy', guest ? 'On this device' : VISIBILITY[visibility], '#C3DEE8', <LockIcon />)}
        {row('lists', archived === 0 ? 'None archived' : `${archived} archived`, '#F3C3B6', <ListsIcon />)}
        {row('membership', member ? MEMBERSHIP : 'Free', '#F3C6D2', <RibbonIcon />)}
        {row('about', `v${appVersion}`, '#DDD0EA', <AboutIcon />)}
        {showDeveloper ? row('developer', 'Test switches', '#E4DFD2', <SwitchIcon />) : null}
      </View>
    </View>
  );
}

/** Whose settings these are, and the way to the account. */
function You({ open, onOpen }: { open: boolean; onOpen: (section: SectionId) => void }) {
  const name = useSession((state) => state.profile?.displayName);
  const username = useSession((state) => state.profile?.username);
  const guest = useSession((state) => state.status === 'guest');
  const avatarId = useMyAvatar();
  const { lines } = useLarger();
  const state = guest ? 'No account' : `@${username ?? 'you'}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${LABELS.account}. ${state}`}
      aria-selected={open}
      aria-current={open ? 'page' : undefined}
      onPress={() => {
        haptic.tap();
        onOpen('account');
      }}
      style={({ pressed }) => [styles.you, open && styles.youOpen, { opacity: pressed ? 0.7 : 1 }]}>
      <Avatar id={avatarId} size={60} ring />
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{guest || !name ? 'Guest' : name}</Text>
        <Text style={styles.state} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{state}</Text>
        <Text style={styles.account} maxFontSizeMultiplier={PLAIN}>{LABELS.account}</Text>
      </View>
      <IconChevronRight size={20} color={colors.ink} strokeWidth={2} />
    </Pressable>
  );
}

function Row({ id, state, colour, icon, open, beside, onOpen }: {
  id: SectionId; state: string; colour: string; icon: ReactNode; open: boolean; beside: boolean; onOpen: (section: SectionId) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${LABELS[id]}. ${state}`}
      aria-selected={open}
      aria-current={open ? 'page' : undefined}
      onPress={() => {
        haptic.tap();
        onOpen(id);
      }}
      style={({ pressed }) => [styles.row, open && styles.rowOpen, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: colour }]}>{icon}</View>
      <View style={styles.words}>
        <Text style={[styles.label, open && styles.labelOpen]} maxFontSizeMultiplier={PLAIN}>{LABELS[id]}</Text>
        <Text style={styles.state} maxFontSizeMultiplier={PLAIN}>{state}</Text>
      </View>
      {beside ? null : <IconChevronRight size={18} color={colors.pencil} strokeWidth={2} />}
    </Pressable>
  );
}

// --- What each is drawn as ---------------------------------------------------

const line = { fill: 'none', stroke: colors.ink, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const Icon = ({ children }: { children: ReactNode }) => <Svg width={26} height={26} viewBox="0 0 26 26">{children}</Svg>;

function BellIcon({ on }: { on: boolean }) {
  return (
    <Icon>
      <Path d="M5 18.6Q7.4 16.4 7.4 11.6Q7.4 5.4 13 5.2T18.6 11.6Q18.6 16.4 21 18.6Z" {...line} fill={on ? '#FFFDF8' : 'none'} />
      <Path d="M13 3V5.2M10.6 21.4Q13 23.8 15.4 21.4" {...line} />
      {on ? null : <Path d="M4 4.6L22 21.6" {...line} />}
    </Icon>
  );
}

const LockIcon = () => (
  <Icon>
    <Path d="M8.6 11.6V8.4Q8.6 3.8 13 3.8T17.4 8.4V11.6" {...line} />
    <Rect x={5.4} y={11.4} width={15.2} height={11} rx={2} {...line} fill="#FFFDF8" />
    <Path d="M13 15.6V18.2" {...line} />
  </Icon>
);

const ListsIcon = () => (
  <Icon>
    <Rect x={5} y={3.6} width={16} height={19} rx={1.6} {...line} fill="#FFFDF8" />
    <Path d="M8.2 9L9.4 10.2L11.4 7.4M13.6 9H17.8M8.2 14L9.4 15.2L11.4 12.4M13.6 14H17.8M13.6 18.8H17.8" {...line} strokeWidth={1.5} />
  </Icon>
);

const RibbonIcon = () => (
  <Icon>
    <Path d="M9 14.6L6.8 23L11 20.8L13 23.4L15 20.8L19.2 23L17 14.6" {...line} />
    <Circle cx={13} cy={9.6} r={6.6} {...line} fill="#FFFDF8" />
    <Path d="M10.2 9.8L12.2 11.8L15.8 7.6" {...line} strokeWidth={1.6} />
  </Icon>
);

const AboutIcon = () => (
  <Icon>
    <Circle cx={13} cy={13} r={9.6} {...line} fill="#FFFDF8" />
    <Path d="M13 12.2V18M13 8.2V8.3" {...line} strokeWidth={2.2} />
  </Icon>
);

const SwitchIcon = () => (
  <Icon>
    <Path d="M4 8.4H22M4 17.6H22" {...line} />
    <Circle cx={9} cy={8.4} r={3} {...line} fill="#FFFDF8" />
    <Circle cx={17} cy={17.6} r={3} {...line} fill="#FFFDF8" />
  </Icon>
);

const styles = StyleSheet.create({
  you: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: sage.paper, borderRadius: 14, paddingVertical: space.lg, paddingLeft: space.lg, paddingRight: space.md },
  youOpen: { boxShadow: `inset 0px 0px 0px 2px ${colors.ink}` },
  words: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.5, color: colors.ink },
  account: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 20, color: colors.ink, textDecorationLine: 'underline', marginTop: 2 },
  rows: { marginTop: space.md, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.sm, paddingHorizontal: space.sm, marginHorizontal: -space.sm, borderRadius: 12 },
  rowOpen: { backgroundColor: '#FFF0A0' },
  icon: { width: 46, height: 46, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, letterSpacing: -0.2, color: colors.ink },
  labelOpen: { fontFamily: font.inter.bold },
  state: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#565145' },
});
