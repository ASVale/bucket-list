import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { getBackend } from '@/services/backend';
import { socialCache } from '@/services/backend/cache';
import { font } from '@/theme/fonts';

import { BucketLine } from '../../brand/BucketLoad';
import { useInvitation } from '../../onboarding/useInvitation';
import { Entry, Sheet } from '../../sheets/Sheet';
import { InkButton, TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { Done, ProblemLine, useAct, useBack } from '../bits';
import { GuestCard, useCanMeet } from '../Guest';
import { groupPath, personPath } from '../paths';

/** A friend's link, opened by somebody who has an account already. */
export function InvitationPage() {
  const close = useBack();
  const router = useRouter();
  const can = useCanMeet();
  const { invitation, again } = useInvitation();
  const { busy, problem, run } = useAct();
  const [done, setDone] = useState<{ name: string; friendId: string; groupId: string | null } | null>(null);

  const leave = () => {
    void getBackend().auth.invitations?.drop();
    close();
  };
  const accept = async (code: string, name: string) => {
    const result = await run(() => getBackend().auth.invitations!.accept(code));
    if (!result?.ok) return;
    haptic.thud();
    await getBackend().auth.invitations?.drop();
    ['friends/', 'groups/', 'profile/', 'feed/'].forEach((prefix) => socialCache.invalidate(prefix));
    setDone({ name, ...result.value });
  };

  if (!can) return <Sheet eyebrow="Friends" title="An invitation" closeLabel="Close" onClose={close}><Entry><GuestCard /></Entry></Sheet>;
  if (done) {
    return (
      <Sheet eyebrow="Friends" title={`You and ${done.name} are friends`} closeLabel="Done" onClose={close}>
        <Entry mark="done">
          <Done>{done.groupId ? 'There’s a group they would like you in, too. You can say yes or no.' : 'Nobody sees a list of yours unless you show it to them.'}</Done>
          <View style={styles.buttons}>
            <InkButton
              label={done.groupId ? 'See the group' : `See ${done.name}’s page`}
              onPress={() => router.replace(done.groupId ? groupPath(done.groupId) : personPath(done.friendId))}
            />
          </View>
        </Entry>
      </Sheet>
    );
  }
  const seen = invitation.is === 'good' ? invitation.seen : null;
  const name = seen?.invitedBy;
  if (invitation.is === 'good' && name && !seen.yours) {
    return (
      <Sheet eyebrow="Friends" title={`${name} has invited you`} closeLabel="Close" onClose={close}>
        <Entry>
          <Text style={styles.text}>
            {seen.toGroup
              ? `Say yes and the two of you are friends, and ${name} can ask you into a group. You choose about that separately.`
              : 'Say yes and the two of you are friends. Nobody sees a list of yours unless you show it to them.'}
          </Text>
          <View style={styles.buttons}>
            <InkButton label={busy ? 'One moment…' : 'Yes, be friends'} onPress={() => void accept(invitation.code, name)} />
            <TextButton label="No, thank you" onPress={leave} />
          </View>
          <ProblemLine error={problem} />
        </Entry>
      </Sheet>
    );
  }
  return (
    <Sheet eyebrow="Friends" title={seen?.yours ? 'This is your own invitation' : 'An invitation'} closeLabel="Close" onClose={leave}>
      <Entry>
        {invitation.is === 'looking' ? <BucketLine label="Reading your invitation" /> : null}
        {invitation.is === 'unknown' ? <><ProblemLine error={invitation.error} /><TextButton label="Try again" onPress={again} /></> : null}
        {invitation.is === 'none' ? <Text style={styles.text}>There is no invitation waiting for you. Open the link again if you were sent one.</Text> : null}
        {invitation.is === 'bad' ? <Text style={styles.text}>That invitation doesn’t work any more. Each one is for one person, and lasts 14 days. You have an account already, so a friend can also find you by your username.</Text> : null}
        {seen?.yours ? <Text style={styles.text}>Send it to the friend you made it for. Opening it yourself hasn’t used it up.</Text> : null}
        {seen && !name ? <Text style={styles.text}>This one is for making a new account, and you have yours. It hasn’t been used up.</Text> : null}
      </Entry>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 23, color: colors.ink },
  buttons: { gap: space.xs, marginTop: space.lg },
});
