import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { titleById } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useMyAvatar, useMyTitle } from '@/state/myLook';
import { useRewards } from '@/state/rewards';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars';
import { LevelObject } from '../rewards/art';
import { NameTape } from '../rewards/NameTape';
import { monthName } from '../rewards/words';
import { Sketch } from '../sketch/Sketch';
import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';

const STOCK = '#F6E8C6';
const PRINT = '#5E4522';

/** The keeper's card from sign-up, now in use: laminated, sewn to and carried about. */
export function MembershipCard({ width }: { width: number }) {
  const router = useRouter();
  const { lines } = useLarger();
  const profile = useSession((state) => state.profile);
  const guest = useSession((state) => state.status !== 'signed-in');
  const avatarId = useMyAvatar();
  const titleId = useMyTitle();
  const level = useRewards((state) => state.level.level);
  const levelName = useRewards((state) => state.level.name);
  const name = profile?.displayName?.trim() || (guest ? 'A guest' : 'No name yet');
  const face = Math.min(116, Math.round(width * 0.29));
  const since = profile ? new Date(profile.createdAt) : null;
  const go = (to: string) => () => {
    haptic.tap();
    router.push(to as Href);
  };
  return (
    <View style={[styles.card, { width }]}>
      <View style={styles.keyline} />
      <View style={styles.slot} />
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your avatar. Choose another"
          onPress={go('/me/avatar')}
          style={({ pressed }) => [styles.photo, { transform: [{ rotate: '-2.5deg' }, { scale: pressed ? 0.96 : 1 }] }]}>
          <Avatar id={avatarId} size={face} ring />
          <Svg width={20} height={40} style={styles.clip}>
            <Path d="M5 30V9Q5 3 10 3Q15 3 15 9V33Q15 37 11.6 37Q8.4 37 8.4 33V13" fill="none" stroke="#8D959A" strokeWidth={2} strokeLinecap="round" />
          </Svg>
        </Pressable>
        <View style={styles.writing}>
          <Text style={styles.print} maxFontSizeMultiplier={PLAIN} numberOfLines={lines(1)}>{guest ? 'Profile' : 'Your profile'}</Text>
          <View style={styles.nameLine}>
            <Text style={styles.name} maxFontSizeMultiplier={PLAIN} numberOfLines={lines(2)}>{name}</Text>
          </View>
          <Text style={styles.username} maxFontSizeMultiplier={PLAIN} numberOfLines={lines(1)}>
            {profile?.username ? `@${profile.username}` : 'no username yet'}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your title: ${titleById(titleId)?.name ?? ''}. Choose another`}
        onPress={go('/me/titles')}
        style={({ pressed }) => [styles.tape, { opacity: pressed ? 0.7 : 1 }]}>
        <NameTape id={titleId} size={18} sewn />
      </Pressable>
      {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
      <View style={styles.foot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Level ${level}, ${levelName}. See every level`}
          onPress={go(`/me/trophies/level-${level}`)}
          style={({ pressed }) => [styles.level, { opacity: pressed ? 0.6 : 1 }]}>
          <LevelObject level={level} size={46} />
          <View style={styles.levelText}>
            <Text style={styles.print} maxFontSizeMultiplier={PLAIN}>Level {level}</Text>
            <Text style={styles.levelName} maxFontSizeMultiplier={PLAIN}>{levelName}</Text>
          </View>
        </Pressable>
        <View style={styles.right}>
          <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit your profile"
              onPress={go('/me/edit')}
              style={({ pressed }) => [styles.edit, { opacity: pressed ? 0.5 : 1 }]}>
              <Sketch mark="box" color={PRINT} strokeWidth={1.2} seed={6} style={styles.editBox} />
              <Text style={styles.editText} maxFontSizeMultiplier={PLAIN}>Edit</Text>
            </Pressable>
          {since && !guest ? (
            <Text style={styles.print} maxFontSizeMultiplier={PLAIN}>since {monthName(since.getMonth() + 1).slice(0, 3)} {since.getFullYear()}</Text>
          ) : null}
        </View>
      </View>
      {/* The laminate catching the light. */}
      <Svg style={styles.shine} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Path d="M58 0H72L34 100H20Z" fill="#FFFFFF" opacity={0.17} />
        <Path d="M76 0H79L41 100H38Z" fill="#FFFFFF" opacity={0.17} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: STOCK, borderRadius: 14, paddingHorizontal: 20, paddingTop: 36, paddingBottom: 14, borderWidth: 1, borderColor: '#FFF9E8', boxShadow: '3px 9px 20px rgba(44,40,18,0.3)' },
  keyline: { position: 'absolute', left: 8, right: 8, top: 8, bottom: 8, borderWidth: 1, borderColor: '#C0392F', borderRadius: 8, opacity: 0.5 },
  slot: { position: 'absolute', top: 15, alignSelf: 'center', width: 54, height: 10, borderRadius: 5, backgroundColor: '#C9D5B8', boxShadow: 'inset 1px 2px 2px rgba(50,40,20,0.4)' },
  row: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  photo: { borderRadius: 80, boxShadow: '1px 3px 7px rgba(50,40,20,0.3)' },
  clip: { position: 'absolute', top: -14, left: '24%' },
  writing: { flex: 1, minWidth: 0 },
  print: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 16, color: PRINT },
  nameLine: { borderBottomWidth: 1, borderBottomColor: '#CDB685', marginTop: 4 },
  name: { fontFamily: font.caveat.bold, fontSize: 34, lineHeight: 38, color: '#1F3F7A' },
  username: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 20, color: PRINT, marginTop: 3 },
  tape: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start', maxWidth: '100%', marginTop: space.md, marginLeft: 3, transform: [{ rotate: '-0.8deg' }] },
  bio: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: '#3E3420', marginTop: space.sm },
  foot: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md, marginTop: space.sm, borderTopWidth: 1, borderTopColor: '#DEC996', paddingTop: 6 },
  level: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: minTouch },
  levelText: { flex: 1 },
  levelName: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  right: { alignItems: 'flex-end' },
  edit: { minHeight: minTouch, minWidth: 58, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  editBox: { top: 7, bottom: 7 },
  editText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  shine: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
});
