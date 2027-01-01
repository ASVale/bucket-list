import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { INTERESTS, LIMITS, validateBio, validateDisplayName, type ProfileVisibility } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, MyProfile, ProfileUpdate } from '@/services/backend/types';
import { useMyAvatar, useMyTitle } from '@/state/myLook';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { LiveText, LiveView } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars';
import { AccountPrompt } from '../onboarding/AccountPrompt';
import { InterestSticker } from '../onboarding/InterestSticker';
import { LineField } from '../onboarding/LineField';
import { TickLine } from '../onboarding/TickLine';
import { useAvailability, type Availability } from '../onboarding/useUsername';
import { generalProblem, nameProblem, usernameProblem } from '../onboarding/words';
import { NameTape } from '../rewards/NameTape';
import { Entry, Sheet } from '../sheets/Sheet';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { useBack } from '../social/bits';
import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';

const WHO: readonly { id: ProfileVisibility; label: string; note: string }[] = [
  { id: 'private', label: 'Only me', note: 'Others see your name, username, avatar and title, and nothing more. You are only found by your exact username.' },
  { id: 'friends', label: 'Friends', note: 'Friends can also see your bio, interests and badges.' },
  { id: 'public', label: 'Anyone', note: 'So can everybody else who uses the app.' },
];

export function EditSheet() {
  const profile = useSession((state) => state.profile);
  const close = useBack('/me');
  if (!profile) return <Sheet eyebrow="Your profile" title="Edit profile" closeLabel="Close" onClose={close} />;
  // Filled in once from the card as it was; a save closes the sheet.
  return <Form key={profile.id} profile={profile} onClose={close} />;
}

function Form({ profile, onClose }: { profile: MyProfile; onClose: () => void }) {
  const router = useRouter();
  const guest = useSession((state) => state.status !== 'signed-in');
  const avatar = useMyAvatar();
  const title = useMyTitle();
  const [name, setName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username ?? '');
  const [bio, setBio] = useState(profile.bio);
  const [interests, setInterests] = useState<readonly string[]>(profile.interests);
  const [who, setWho] = useState(profile.profileVisibility);
  const [shares, setShares] = useState(profile.shareActivity);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<BackendError | null>(null);

  const free = useAvailability(username);
  const checkedName = validateDisplayName(name);
  const checkedBio = validateBio(bio);
  const nameChanged = name !== profile.displayName;
  const usernameChanged = !guest && username.trim() !== (profile.username ?? '');

  const changes: ProfileUpdate = {
    ...(nameChanged && checkedName.ok ? { displayName: checkedName.value } : null),
    ...(usernameChanged ? { username } : null),
    ...(bio !== profile.bio && checkedBio.ok ? { bio: checkedBio.value } : null),
    ...(interests.join() !== profile.interests.join() ? { interests: [...interests] } : null),
    ...(who !== profile.profileVisibility ? { profileVisibility: who } : null),
    ...(shares !== profile.shareActivity ? { shareActivity: shares } : null),
  };
  const dirty = Object.keys(changes).length > 0 || nameChanged || bio !== profile.bio;
  const nameWrong = nameChanged && !checkedName.ok;
  const usernameWrong = usernameChanged && (free.is === 'wrong' || free.is === 'nothing');
  const stuck = nameWrong || usernameWrong || !checkedBio.ok;

  const save = async () => {
    if (busy) return;
    if (stuck) {
      haptic.warned();
      return;
    }
    setBusy(true);
    setProblem(null);
    const result = await useSession.getState().updateProfile(changes);
    setBusy(false);
    if (result.ok) {
      haptic.ticked();
      onClose();
    } else {
      haptic.warned();
      setProblem(result.error);
    }
  };
  const { big } = useLarger();
  const fields = problem?.kind === 'invalid' ? problem.fields : undefined;
  const badUsername = fields?.username;

  return (
    <Sheet
      eyebrow="Your profile"
      title="Edit profile"
      closeLabel="Close"
      onClose={() => (dirty && !leaving ? setLeaving(true) : onClose())}
      under={leaving ? (
        <LiveView style={styles.leaving}>
          <Text style={styles.leavingText}>You have changes that aren’t saved.</Text>
          <View style={styles.buttons}>
            <InkButton label="Save them" onPress={save} />
            <PencilButton label="Leave without" onPress={onClose} />
          </View>
        </LiveView>
      ) : undefined}>
      <Entry>
        <View style={[styles.look, big && styles.lookTall]}>
          <Avatar id={avatar} size={76} ring />
          <View style={big ? styles.lookUnder : styles.lookText}>
            <NameTape id={title} size={16} />
            <View style={styles.links}>
              <TextButton label="Change avatar" onPress={() => router.push('/me/avatar' as Href)} />
              <TextButton label="Change title" onPress={() => router.push('/me/titles' as Href)} />
            </View>
          </View>
        </View>
      </Entry>
      <Entry>
        <LineField
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={LIMITS.displayName + 10}
          autoCapitalize="words"
          autoComplete="off"
          wrong={nameWrong}
          under={<Under wrong={nameWrong || Boolean(fields?.displayName)}>{nameWrong && !checkedName.ok ? nameProblem(checkedName.reason) : fields?.displayName ? nameProblem(fields.displayName) : 'What people see. It needn’t be your real one.'}</Under>}
        />
        {guest ? null : (
          <LineField
            label="Username"
            value={username}
            onChangeText={setUsername}
            before={<Text style={styles.at}>@</Text>}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            wrong={usernameWrong || Boolean(badUsername)}
            under={<Under wrong={usernameWrong || Boolean(badUsername)}>{badUsername ? usernameProblem(badUsername) : usernameLine(free, usernameChanged)}</Under>}
          />
        )}
      </Entry>
      {guest ? (
        <Entry><AccountPrompt reason="A username, a bio and choosing who sees what come with an account." /></Entry>
      ) : (
        <>
          <Entry label="A line about you">
            <PencilField
              value={bio}
              onChangeText={setBio}
              multiline
              accessibilityLabel="A line about you"
              placeholder="Slowly eating my way round the coast."
              placeholderTextColor={colors.faint}
              maxFontSizeMultiplier={PLAIN}
              style={[styles.bio, !checkedBio.ok && { borderColor: colors.margin }]}
            />
            <Under wrong={!checkedBio.ok} counts>
              {!checkedBio.ok && bio.length <= LIMITS.bio ? 'That can’t be used. Try putting it another way.' : `${bio.length} of ${LIMITS.bio} characters`}
            </Under>
          </Entry>
          <Entry label="What you’re into">
            <Text style={styles.note}>Used to suggest lists, and shown on your profile.</Text>
            <View style={styles.stickers}>
              {INTERESTS.map(({ id, name: label }) => {
                const on = interests.includes(id);
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="checkbox"
                    aria-checked={on}
                    accessibilityLabel={label}
                    onPress={() => {
                      haptic.step();
                      setInterests(on ? interests.filter((one) => one !== id) : [...interests, id]);
                    }}
                    style={({ pressed }) => [styles.sticker, on && styles.stickerOn, { opacity: pressed ? 0.6 : 1 }]}>
                    <View style={{ opacity: on ? 1 : 0.42 }}><InterestSticker id={id} size={38} /></View>
                    <Text style={[styles.stickerText, on && styles.stickerTextOn]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Entry>
          <Entry label="Who can see your profile">
            <View accessibilityRole="radiogroup">
              {WHO.map(({ id, label, note }) => <TickLine key={id} radio label={label} note={note} on={who === id} onChange={() => setWho(id)} />)}
            </View>
            <Text style={styles.note}>Each list has its own setting. Only people in your groups can see your notes, and your pictures are never shown to anyone.</Text>
          </Entry>
          <Entry label="Your news">
            <TickLine
              label="Share what I tick off"
              note={who === 'private' ? 'Nobody sees it while your profile is only for you.' : 'It appears in friends’ news, for lists they are allowed to see.'}
              on={shares}
              onChange={setShares}
            />
          </Entry>
        </>
      )}
      <Entry>
        {problem && problem.kind !== 'invalid' ? <Text style={styles.problem} accessibilityRole="alert">{saveProblem(problem, usernameChanged)}</Text> : null}
        {stuck ? <Text style={styles.problem}>Something above needs putting right first.</Text> : null}
        <InkButton label={busy ? 'Saving' : 'Save'} onPress={() => (dirty ? save() : onClose())} />
      </Entry>
    </Sheet>
  );
}

function usernameLine(free: Availability, changed: boolean): string {
  if (!changed) return 'How friends find you.';
  switch (free.is) {
    case 'checking':
      return 'Looking it up.';
    case 'free':
      return 'That one is free.';
    case 'wrong':
      return usernameProblem(free.reason);
    case 'nothing':
      return usernameProblem('empty');
    case 'unknown':
      return 'Can’t check just now. It will be checked when you save.';
  }
}

/** A limit met while changing a username is about the username, not about haste. */
function saveProblem(error: BackendError, username: boolean): string {
  if (error.kind === 'rate-limited' && username) {
    const days = Math.max(1, Math.ceil(error.retryAfterMs / 86_400_000));
    return `Your username has been changed a few times lately. It can be changed again in ${days === 1 ? 'about a day' : `${days} days`}.`;
  }
  return generalProblem(error);
}

/** `counts` is for one that changes with every letter: only what is wrong is spoken. */
function Under({ children, wrong, counts = false }: { children: string; wrong: boolean; counts?: boolean }) {
  if (counts && !wrong) return <Text style={styles.under}>{children}</Text>;
  return <LiveText style={[styles.under, wrong && styles.wrong]} arrives={counts}>{children}</LiveText>;
}

const styles = StyleSheet.create({
  look: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  lookText: { flex: 1, minWidth: 0 },
  // Larger: the words go under the picture.
  lookTall: { flexDirection: 'column', alignItems: 'flex-start' },
  lookUnder: { alignSelf: 'stretch' },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, marginTop: 4 },
  at: { fontFamily: font.mono.medium, fontSize: 20, color: colors.pencil, marginRight: 2 },
  under: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5E594F', marginBottom: space.sm },
  wrong: { color: '#B3282D' },
  bio: { minHeight: 92, borderWidth: 1.4, borderColor: colors.faint, borderRadius: 3, padding: space.md, fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: colors.ink, textAlignVertical: 'top', marginBottom: 6 },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5E594F', marginBottom: space.sm },
  stickers: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sticker: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 11, paddingLeft: 3, borderRadius: 4 },
  stickerOn: { backgroundColor: '#FFF1A6' },
  stickerText: { fontFamily: font.inter.medium, fontSize: 14.5, lineHeight: 20, color: '#5E594F' },
  stickerTextOn: { fontFamily: font.inter.semibold, color: colors.ink },
  problem: { fontFamily: font.inter.medium, fontSize: 14.5, lineHeight: 21, color: '#B3282D', marginBottom: space.md },
  leaving: { backgroundColor: '#FFF1A6', padding: space.md, borderRadius: 3, marginTop: space.sm },
  leavingText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
});
