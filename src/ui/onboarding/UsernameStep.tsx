import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, type ScrollViewInstance, StyleSheet, Text, type TextInputInstance, View } from 'react-native';

import { LIMITS, normaliseUsername, validateDisplayName } from '@/core';
import { AVATARS } from '@/core/rewards/catalogue/avatars';
import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { preloadAvatars } from '../avatars';
import { InkButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { pathTo, useFlow } from './flow';
import { LineField } from './LineField';
import { PageLink, Small } from './PlainWords';
import { Problem, StepPage } from './StepPage';
import { TickLine } from './TickLine';
import { TooYoung } from './TooYoung';
import { useAvailability, useIdeas } from './useUsername';
import { generalProblem, nameProblem, usernameProblem } from './words';
import { LiveText } from '../a11y/Live';

const FREE_AVATARS = AVATARS.filter((avatar) => avatar.rule.by === 'free').map((avatar) => avatar.id);

type Wrong = Partial<Record<'name' | 'username' | 'age' | 'terms' | 'saving', string>>;

export function UsernameStep() {
  const router = useRouter();
  const profile = useSession((state) => state.profile);
  const confirmed = Boolean(profile?.ageConfirmedAt);
  const [name, setName] = useState(() => useFlow.getState().name ?? profile?.displayName ?? '');
  const [username, setUsername] = useState(() => useFlow.getState().username ?? profile?.username ?? '');
  // Said before the email page, unless sign-up was left and picked up again.
  const saidSo = useFlow((state) => state.ofAge);
  const [ticked, setTicked] = useState(false);
  const ofAge = saidSo || ticked;
  const [agreed, setAgreed] = useState(false);
  const [young, setYoung] = useState(false);
  const [wrong, setWrong] = useState<Wrong>({});
  const [saving, setSaving] = useState(false);
  const usernameField = useRef<TextInputInstance>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const availability = useAvailability(username);
  const ideas = useIdeas(name);

  // The next page is all pictures: have them ready.
  useEffect(() => preloadAvatars(FREE_AVATARS), []);

  if (young) return <TooYoung onMistake={() => setYoung(false)} />;

  const clear = (key: keyof Wrong) => setWrong((old) => ({ ...old, [key]: undefined, saving: undefined }));
  const writeName = (text: string) => {
    setName(text);
    useFlow.setState({ name: text });
    clear('name');
  };
  const writeUsername = (text: string) => {
    setUsername(text);
    useFlow.setState({ username: normaliseUsername(text) });
    clear('username');
  };

  const save = async () => {
    if (saving) return;
    const checkedName = validateDisplayName(name);
    const found: Wrong = {};
    if (!checkedName.ok) found.name = nameProblem(checkedName.reason);
    if (availability.is === 'nothing') found.username = usernameProblem('empty');
    if (availability.is === 'wrong') found.username = usernameProblem(availability.reason);
    if (!confirmed && !ofAge) found.age = 'Tick this if you are 16 or over. If you’re not, say so just below.';
    if (!confirmed && !agreed) found.terms = 'This one needs a tick too before there can be an account.';
    if (Object.keys(found).length > 0) {
      setWrong(found);
      haptic.warned();
      if (found.name || found.username) scroller.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setSaving(true);
    const { chooseUsername, confirmAge } = useSession.getState();
    let result = await chooseUsername(username, name);
    if (result.ok && !confirmed) result = await confirmAge();
    setSaving(false);
    if (result.ok) {
      haptic.ticked();
      useFlow.setState({ name: null, username: null });
      router.push(pathTo('avatar'));
      return;
    }
    haptic.warned();
    if (result.error.kind === 'invalid') {
      const { fields } = result.error;
      setWrong({
        name: fields.displayName && nameProblem(fields.displayName),
        username: fields.username && usernameProblem(fields.username),
      });
      scroller.current?.scrollTo({ y: 0, animated: true });
    } else setWrong({ saving: generalProblem(result.error) });
  };

  const usernameWrong = wrong.username ?? (availability.is === 'wrong' ? usernameProblem(availability.reason) : null);
  const others = ideas.filter((idea) => idea !== normaliseUsername(username));

  return (
    <StepPage
      scroller={scroller}
      heading="Whose card is it?"
      footer={
        <View>
          {wrong.saving ? <Problem>{wrong.saving}</Problem> : null}
          <InkButton label={saving ? 'Writing it down…' : 'That’s me'} onPress={() => void save()} />
        </View>
      }>
      <LineField
        label="Your name"
        value={name}
        onChangeText={writeName}
        onSubmitEditing={() => usernameField.current?.focus()}
        submitBehavior="submit"
        returnKeyType="next"
        autoComplete="nickname"
        textContentType="nickname"
        autoCorrect={false}
        maxLength={LIMITS.displayName + 10}
        placeholder="Alex"
        wrong={Boolean(wrong.name)}
        style={styles.hand}
        under={
          wrong.name ? <Problem>{wrong.name}</Problem> : <Small>A first name or a nickname is plenty.</Small>
        }
      />

      <View style={styles.gap}>
        <LineField
          ref={usernameField}
          label="Username"
          before={
            <Text style={styles.at} aria-hidden maxFontSizeMultiplier={PLAIN}>
              @
            </Text>
          }
          after={
            availability.is === 'free' ? (
              <LiveText style={styles.free}>
                yours
              </LiveText>
            ) : null
          }
          value={username}
          onChangeText={writeUsername}
          onSubmitEditing={() => void save()}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="done"
          maxLength={LIMITS.username + 10}
          wrong={Boolean(usernameWrong)}
          under={
            usernameWrong ? (
              <Problem>{usernameWrong}</Problem>
            ) : (
              <Small>
                {availability.is === 'checking'
                  ? 'Seeing if it’s free…'
                  : availability.is === 'unknown'
                    ? 'Couldn’t check that just now. We’ll try again when you save it.'
                    : 'How friends find you. You can change it later.'}
              </Small>
            )
          }
        />
        {others.length > 0 ? (
          <View style={styles.ideas}>
            {others.map((idea) => (
              <Pressable
                key={idea}
                accessibilityRole="button"
                accessibilityLabel={`Use ${idea}, which is free`}
                onPress={() => {
                  haptic.step();
                  writeUsername(idea);
                }}
                style={({ pressed }) => [styles.idea, { opacity: pressed ? 0.55 : 1 }]}>
                <Sketch mark="box" color={colors.pencil} strokeWidth={1.2} seed={idea.length} style={styles.ideaBox} />
                <Text style={styles.ideaText}>@{idea}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.seen}>
        <Small>
          Other people see your name and username when you comment, publish a list, or join a group, even if your
          profile is private.
        </Small>
      </View>

      {confirmed ? null : (
        <View style={styles.promises}>
          {saidSo ? null : (
            <TickLine
              label="I’m 16 or over"
              on={ticked}
              wrong={Boolean(wrong.age)}
              onChange={(on) => {
                setTicked(on);
                clear('age');
              }}
            />
          )}
          {wrong.age ? <Problem>{wrong.age}</Problem> : null}
          <TickLine
            label="I agree to the terms, and I’ve seen what is kept about me"
            on={agreed}
            wrong={Boolean(wrong.terms)}
            onChange={(on) => {
              setAgreed(on);
              clear('terms');
            }}
          />
          {wrong.terms ? <Problem>{wrong.terms}</Problem> : null}
          <Small>
            Read <PageLink to="terms">the terms</PageLink> and{' '}
            <PageLink to="privacy-policy">the privacy page</PageLink>.
          </Small>
          {saidSo ? null : (
            <TextButton
              label="I’m under 16"
              onPress={() => {
                setName('');
                setUsername('');
                setYoung(true);
              }}
            />
          )}
        </View>
      )}
    </StepPage>
  );
}

const styles = StyleSheet.create({
  hand: { fontFamily: font.caveat.bold, fontSize: 32, color: '#1F3F7A', letterSpacing: 0 },
  gap: { marginTop: space.lg },
  at: { fontFamily: font.inter.semibold, fontSize: 21, color: colors.pencil, marginRight: 1 },
  free: { fontFamily: font.caveat.bold, fontSize: 24, color: colors.tickGreen, paddingHorizontal: space.sm },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm, marginTop: space.xs },
  idea: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.md },
  ideaBox: { top: 4, bottom: 4 },
  ideaText: { fontFamily: font.mono.medium, fontSize: 14, color: colors.ink },
  seen: { marginTop: space.lg, paddingLeft: space.md, borderLeftWidth: 3, borderLeftColor: colors.highlighter },
  promises: { marginTop: space.lg, gap: space.xs },
});
