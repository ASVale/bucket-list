import { useCallback, useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { getBackend } from '@/services/backend';
import type { BackendError, MyInvitation } from '@/services/backend/types';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { BucketLine } from '../../brand/BucketLoad';
import { InkButton, TextButton } from '../../sketch/buttons';
import { colors, minTouch, space } from '../../tokens';
import { Done, ProblemLine, SmallButton, useAct } from '../bits';
import { page } from '../look';
import { count } from '../words';

const DAY = 86_400_000;
const daysLeft = (expiresAt: string) => {
  const days = Math.max(1, Math.ceil((Date.parse(expiresAt) - Date.now()) / DAY));
  return `Works for ${count(days, 'more day')}`;
};

/** Whether there is anybody to invite people to: only with a server. */
export const canInvite = () => getBackend().auth.invitations !== undefined;

/**
 * A link for somebody who has no account yet: making one, handing it over, and the ones
 * still out. From a group it asks them in there as well.
 */
export function InviteLink({ group }: { group?: { id: string; name: string } }) {
  const [made, setMade] = useState<{ id: string; link: string } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [open, setOpen] = useState<MyInvitation[] | null>(null);
  const [trouble, setTrouble] = useState<BackendError | null>(null);
  const { busy, problem, run } = useAct();
  const web = Platform.OS === 'web';
  // A computer may have a share sheet too, but nobody there looks for one.
  const shares = !web || (typeof navigator !== 'undefined' && 'share' in navigator && navigator.maxTouchPoints > 0);

  const look = useCallback(
    () => void getBackend().auth.invitations?.mine().then((result) => {
      if (result.ok) setOpen(result.value);
      setTrouble(result.ok ? null : result.error);
    }),
    [],
  );
  useEffect(look, [look]);

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setSaid('Copied. Paste it into a message to them.');
    } catch {
      setSaid('Couldn’t copy it here. Press and hold the link to copy it yourself.');
    }
  };
  const share = async (link: string) => {
    const words = group ? `Come and keep lists with me on Bucket List, in “${group.name}”.` : 'Come and keep lists with me on Bucket List.';
    try {
      const result = await Share.share(Platform.OS === 'ios' ? { message: words, url: link } : { message: `${words} ${link}` });
      if (result.action === Share.sharedAction && !web) setSaid('Handed over.');
    } catch {
      // Closed without sharing, or a browser that cannot. The link is there to be copied.
    }
  };
  const make = async () => {
    setSaid(null);
    const result = await run(() => getBackend().auth.invitations!.make(group?.id));
    if (!result?.ok) return;
    haptic.thud();
    setMade(result.value);
    look();
  };
  const withdraw = async (id: string) => {
    const result = await run(() => getBackend().auth.invitations!.withdraw(id));
    // Used or gone in the meantime comes to the same: it is not there to withdraw.
    if (!result || (!result.ok && result.error.kind !== 'not-found')) return;
    if (made?.id === id) setMade(null);
    look();
  };
  const others = (open ?? []).filter((one) => one.id !== made?.id && (!group || one.group?.id === group.id));

  return (
    <View>
      {made ? (
        <>
          <View style={styles.slip}>
            <Text style={styles.slipSmall} maxFontSizeMultiplier={PLAIN}>{group ? `An invitation to ${group.name}` : 'An invitation to Bucket List'}</Text>
            <Text selectable style={styles.link}>{made.link}</Text>
          </View>
          <View style={styles.row}>
            {shares ? <InkButton label="Share" accessibilityLabel="Share the invitation link" onPress={() => void share(made.link)} style={styles.grow} />
              : <InkButton label="Copy link" onPress={() => void copy(made.link)} style={styles.grow} />}
            {shares && web ? <TextButton label="Copy" accessibilityLabel="Copy the invitation link" onPress={() => void copy(made.link)} /> : null}
          </View>
          {said ? <Done>{said}</Done> : null}
          <Text style={styles.text}>
            Send it to one person: the first to use it can make an account, and is your friend. It works once, for 14
            days, and can’t be shown here again.
          </Text>
          <View style={styles.after}>
            <TextButton label="Withdraw it" destructive onPress={() => void withdraw(made.id)} />
            <TextButton label={busy ? 'Making a link…' : 'Make another'} onPress={() => void make()} />
          </View>
        </>
      ) : (
        <>
          <Text style={[styles.text, { marginTop: 0, marginBottom: space.md }]}>
            {group
              ? `A link for one person. It lets them make an account, makes you friends, and asks them into ${group.name}.`
              : 'A link for one person. It lets them make an account, and makes you friends.'}
          </Text>
          <InkButton label={busy ? 'Making a link…' : 'Make an invitation link'} onPress={() => void make()} />
        </>
      )}
      <ProblemLine error={problem} />
      {open === null && !trouble ? <BucketLine label="Looking for ones you’ve sent" /> : null}
      {trouble ? (
        <>
          <ProblemLine error={trouble} />
          <TextButton label="Try again" onPress={() => void look()} />
        </>
      ) : null}
      {others.length > 0 ? (
        <View style={styles.out}>
          <Text style={styles.outHead} accessibilityRole="header">Not used yet</Text>
          {others.map((one) => (
            <View key={one.id} style={styles.line}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.name}>{one.group && !group ? `For ${one.group.name}` : `Made ${dayOf(one.madeAt)}`}</Text>
                <Text style={styles.small}>{daysLeft(one.expiresAt)}</Text>
              </View>
              <SmallButton label="Withdraw" disabled={busy} accessibilityLabel={`Withdraw the invitation made ${dayOf(one.madeAt)}`} onPress={() => void withdraw(one.id)} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const dayOf = (at: string) => {
  const then = new Date(at);
  const today = new Date();
  if (then.toDateString() === today.toDateString()) return 'today';
  return `on ${then.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
};

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: '#55514A', marginTop: space.md },
  slip: { backgroundColor: page.paper, padding: space.lg, borderRadius: 3, transform: [{ rotate: '-0.6deg' }], boxShadow: `2px 5px 10px ${page.shadow}` },
  slipSmall: { fontFamily: font.inter.medium, fontSize: 13.5, lineHeight: 19, color: page.pencil },
  link: { fontFamily: font.mono.medium, fontSize: 14, lineHeight: 21, color: colors.ink, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.lg },
  grow: { flexGrow: 1 },
  after: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  out: { marginTop: space.lg },
  outHead: { fontFamily: font.inter.semibold, fontSize: 14.5, lineHeight: 20, color: colors.ink },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: Math.max(minTouch, 60), paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.rule },
  name: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
});
