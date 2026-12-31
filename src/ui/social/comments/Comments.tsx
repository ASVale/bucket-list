import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { CommentTarget } from '@/services/backend/types';
import { friendActions, useComments, type ShownComment } from '@/state/social';
import { font } from '@/theme/fonts';

import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { EDGE, INDENT } from '../../sheets/Sheet';
import { TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { Done, Pencilled, ProblemLine, ProblemSlip, useAct } from '../bits';
import { useCanMeet } from '../Guest';
import { ReportSlip } from '../ReportSlip';
import { firstName } from '../words';
import { Composer } from './Composer';
import { CommentEntry, type Asked } from './Entry';
import { reportThing } from './words';
import { LiveText } from '../../a11y/Live';
import { BucketLine } from '../../brand/BucketLoad';

export interface CommentsProps {
  target: CommentTarget;
  /** Said where nobody has written yet. */
  first: string;
  /** In the empty field. Missing: whatever it is on has its own place to write (`SayBox`). */
  label?: string;
}

/**
 * What people have written about one thing, oldest at the top, with room to
 * add to it at the foot. Hangs off a red margin that whatever it is on draws:
 * the item card has one already, and the visitors' book brings its own.
 */
export function Comments({ target, first, label }: CommentsProps) {
  const thread = useComments(target);
  const [opened] = useState(() => Date.now());
  const [asking, setAsking] = useState<{ what: Asked; about: ShownComment } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const { problem, run, clear } = useAct();
  const now = useMinute();
  const can = useCanMeet();

  const arrived = (one: ShownComment) => !one.mine && Date.parse(one.createdAt) > opened;
  const newcomer = thread.items.find(arrived);

  // One being reported leaves the thread at once; its slip has more to say.
  const gone = asking && !thread.items.some((one) => one.id === asking.about.id) ? asking.about : null;
  const rows = [...thread.items, ...(gone ? [gone] : [])].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  const close = () => setAsking(null);

  const remove = async (one: ShownComment) => {
    close();
    const result = await run(() => thread.remove(one.id));
    if (result?.ok) setSaid(one.mine ? 'Your comment is gone.' : 'The comment is gone.');
  };
  const block = async (one: ShownComment) => {
    close();
    const result = await run(() => friendActions.block(one.author.id));
    if (result?.ok) setSaid(`You have blocked ${one.author.displayName}. Neither of you will see the other.`);
  };

  const slipFor = ({ what, about }: NonNullable<typeof asking>) => {
    const name = firstName(about.author.displayName);
    if (what === 'delete') {
      return <ConfirmSlip question="Delete your comment?" consequence="It goes for everyone, for good." confirmLabel="Delete" cancelLabel="Keep it" onCancel={close} onConfirm={() => void remove(about)} />;
    }
    if (what === 'remove') {
      return <ConfirmSlip question={`Remove ${name}’s comment?`} consequence={`It goes for everyone, for good. ${name} isn’t told.`} confirmLabel="Remove" cancelLabel="Leave it" onCancel={close} onConfirm={() => void remove(about)} />;
    }
    if (what === 'block') {
      return <ConfirmSlip question={`Block ${name}?`} consequence={`Neither of you will see the other anywhere: not pages, lists, comments or news. If you are friends, that ends. ${name} isn’t told. You can unblock them later.`} confirmLabel="Block" cancelLabel="Don’t block" onCancel={close} onConfirm={() => void block(about)} />;
    }
    return (
      <>
        <ReportSlip name="this comment" words={reportThing('comment')} onClose={close} onSend={(reason, details) => thread.report(about.id, reason, details || undefined)} />
        {can ? <TextButton label={`Block ${name} as well`} destructive onPress={() => setAsking({ what: 'block', about })} /> : null}
      </>
    );
  };

  return (
    <View>
      {thread.status === 'loading' ? <View style={styles.inset}><Pencilled label="Finding the comments" rows={2} height={64} /></View> : null}
      {thread.status === 'error' && thread.error ? <View style={styles.inset}><ProblemSlip error={thread.error} onAgain={() => void thread.refresh()} /></View> : null}
      {thread.hasMore ? (
        <View style={styles.inset}>
          {thread.loadingMore ? <BucketLine label="Finding earlier comments" />
            : <TextButton label="Earlier comments" onPress={() => void thread.loadMore()} />}
        </View>
      ) : null}
      {rows.map((one) => (
        <View key={one.id}>
          {one === gone ? null : (
            <CommentEntry
              comment={one} now={now} arrived={arrived(one)} canBlock={can}
              onAsk={(what) => {
                clear();
                setSaid(null);
                setAsking({ what, about: one });
              }}
            />
          )}
          {asking?.about.id === one.id ? <View style={[styles.inset, { marginBottom: space.lg }]}>{slipFor(asking)}</View> : null}
        </View>
      ))}
      {thread.status === 'empty' && !gone ? <Text style={[styles.inset, styles.first]}>{first}</Text> : null}
      <LiveText style={styles.hidden}>
        {newcomer ? `${newcomer.author.displayName} has written something` : ''}
      </LiveText>
      <View style={styles.inset}>
        {said ? <Done>{said}</Done> : null}
        <ProblemLine error={problem} />
        {thread.status === 'ready' && thread.error ? <ProblemLine error={thread.error} /> : null}
        {label === undefined || thread.status === 'error' || thread.status === 'loading' ? null : (
          <Composer
            label={label}
            onSend={(body) => {
              setSaid(null);
              return thread.add(body);
            }}
          />
        )}
      </View>
    </View>
  );
}

/** The time, moved on every half a minute, for "5 minutes ago". */
function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const styles = StyleSheet.create({
  inset: { paddingLeft: INDENT, paddingRight: EDGE },
  first: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.pencil, marginBottom: space.sm },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' },
});
