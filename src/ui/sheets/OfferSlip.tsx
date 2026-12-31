import IconBellRinging from '@tabler/icons-react-native/IconBellRinging';
import { useEffect, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/state/settings';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { LiveView } from '@/ui/a11y/Live';

import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { ConfirmSlip } from './ConfirmSlip';
import { useReminderOffer, type OfferPlace } from './reminderOffer';

/**
 * The offer to turn reminders on, and what came of it, on the screen where the
 * date was set. Draws nothing the rest of the time.
 */
export function OfferSlip({ place }: { place: OfferPlace }) {
  const here = useReminderOffer((state) => state.place === place);
  const phase = useReminderOffer((state) => state.phase);
  const { accept, close } = useReminderOffer.getState();

  // Walking away is an answer too: it must not be waiting on the next visit.
  useEffect(
    () => () => {
      const offer = useReminderOffer.getState();
      if (offer.place === place) offer.close();
    },
    [place],
  );
  if (!here) return null;

  if (phase === 'asking' || phase === 'waiting') {
    return (
      <ConfirmSlip
        tone="offer"
        question="Shall I remind you?"
        consequence="The evening before, on the morning, and once more if the day goes by. Never late at night."
        confirmLabel={phase === 'waiting' ? 'One moment…' : 'Yes, remind me'}
        cancelLabel="No thanks"
        onCancel={close}
        onConfirm={() => {
          if (phase === 'asking') void accept();
        }}
      />
    );
  }
  if (phase === 'denied') {
    return (
      <Slip
        title="Your phone said no"
        text="Notifications are switched off for this app, and it can’t ask twice. Allow them in the phone’s own settings, then turn reminders on in ours.">
        <View style={styles.row}>
          <PencilButton label="Leave it" onPress={close} style={styles.button} />
          <InkButton
            label="Open phone settings"
            onPress={() => {
              close();
              Linking.openSettings().catch(() => {});
            }}
            style={styles.button}
          />
        </View>
      </Slip>
    );
  }
  return <Settled inApp={phase === 'in-app'} onClose={close} />;
}

function Settled({ inApp, onClose }: { inApp: boolean; onClose: () => void }) {
  const paceToo = useSettings((state) => state.reminders.paceCheckIns);
  const pace = paceToo ? ', and at most once a week about a list behind its finish date' : '';
  return (
    <Slip
      title={inApp ? 'Noted, but only in here' : 'Reminders are on'}
      text={
        inApp
          ? 'A browser can’t send you notifications, so reminders are listed in the app instead, under Settings. The phone app can send them.'
          : `You’ll hear about what’s due${pace}. They can show on your lock screen with the names of lists and what is due: to hide those, turn on “Hide details on the lock screen” in Settings, under Notifications. You can choose which come, or mute a list, there too.`
      }>
      <TextButton label="Good" onPress={onClose} />
    </Slip>
  );
}

function Slip({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <LiveView says={`${title}. ${text}`} style={styles.slip}>
      <View style={styles.edge} />
      <View style={styles.head}>
        <IconBellRinging size={20} color={colors.ink} strokeWidth={1.8} />
        <Text maxFontSizeMultiplier={PLAIN} style={styles.title}>{title}</Text>
      </View>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{text}</Text>
      {children}
    </LiveView>
  );
}

const styles = StyleSheet.create({
  slip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 3,
    paddingHorizontal: space.lg,
    paddingTop: space.lg + 4,
    paddingBottom: space.sm,
    boxShadow: '2px 6px 14px rgba(60,48,24,0.16)',
    overflow: 'hidden',
  },
  edge: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, backgroundColor: colors.highlighter },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink, flexShrink: 1 },
  text: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.pencil,
    marginTop: space.xs,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.md },
  button: { flexGrow: 1 },
});
