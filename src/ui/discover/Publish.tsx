import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import { INTERESTS, LIMITS, type Item } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, CommunityListSummary } from '@/services/backend/types';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { communityActions } from '@/state/social';
import { useStore } from '@/state/store';
import { useList, useListMeta, type ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { AccountPrompt } from '../onboarding/AccountPrompt';
import { pathTo } from '../onboarding/flow';
import { Chip } from '../sheets/Chip';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { BackButton, Done, Pencilled, ProblemLine, ProblemSlip, Stuck, useAct, useBack } from '../social/bits';
import { useCanMeet } from '../social/Guest';
import { colors, space, type as size } from '../tokens';
import { shop } from './look';
import { listHref, usePublished } from './published';
import { checkBeforePublishing, MAX_TOPICS, type PublishProblems } from './publishCheck';
import { Shelves } from './Shelf';
import { Wall } from './Wall';
import { countLine } from './words';
import { Lined } from '../Lined';

/** Putting one of your lists out for anyone to take, changing it, or taking it down. */
export function PublishPage({ listId }: { listId: string }) {
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const back = useBack(`/list/${listId}` as Href);
  return (
    <View style={styles.fill}>
      <Wall />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 72, paddingHorizontal: gutter }}>
        <View style={styles.column}>
          <BackButton onPress={back} />
          <Which listId={listId} onBack={back} />
        </View>
      </ScrollView>
    </View>
  );
}

/** Everything that has to be true before there is a form to fill in. */
function Which({ listId, onBack }: { listId: string; onBack: () => void }) {
  const router = useRouter();
  const hydrated = useStore((state) => state.hydrated);
  const list = useList(listId);
  const grouped = useListMeta(listId)?.visibility === 'group';
  const can = useCanMeet();
  const half = useSession((state) => state.status === 'onboarding');
  const { ready, error, refresh, published } = usePublished(listId);

  if (!hydrated) return <Waiting />;
  if (!list) {
    return (
      <Note title="No such list" text="It isn’t on this device any more.">
        <InkButton label="Choose another" onPress={() => router.replace('/community/publish' as Href)} />
      </Note>
    );
  }
  if (!can) {
    return (
      <View style={{ marginTop: space.xl }}>
        <Text style={styles.title} accessibilityRole="header">Put it on the shelf</Text>
        <Text style={styles.lead}>Lists for anyone to take have a name on them, so this needs an account.</Text>
        {half ? <InkButton label="Finish my account" onPress={() => router.push(pathTo('username'))} /> : <AccountPrompt reason="Make an account to put your lists out." />}
      </View>
    );
  }
  if (error) return <View style={{ marginTop: space.xl }}><ProblemSlip error={error} onAgain={() => void refresh()} /></View>;
  if (!ready) return <Waiting />;
  if (grouped) {
    return (
      <Note
        title="This one belongs to a group"
        text="Other people may have added things to it, and those aren’t yours to put out. Make a private copy of it with only what you want on it, and publish that.">
        <PencilButton label="Back" onPress={onBack} />
        {published ? <TakeDown published={published} onGone={() => {}} /> : null}
      </Note>
    );
  }
  if (list.items.length === 0) {
    return (
      <Note title="Nothing to put out yet" text="Add something to the list first. Then it can go on the shelf.">
        <InkButton label="Open the list" onPress={() => router.push(`/list/${listId}` as Href)} />
      </Note>
    );
  }
  return <Consignment list={list} published={published} />;
}

const Waiting = () => <View style={{ marginTop: space.xl }}><Pencilled label="Getting the paperwork" rows={3} height={110} /></View>;

function Note({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Stuck style={{ marginTop: space.xl, gap: space.md }}>
      <Text style={styles.noteTitle} accessibilityRole="header">{title}</Text>
      <Text style={styles.text}>{text}</Text>
      {children}
    </Stuck>
  );
}

/** The slip that is filled in when something is left with the shop. */
function Consignment({ list, published }: { list: ListState; published: CommunityListSummary | null }) {
  const router = useRouter();
  const { collection } = list;
  const profile = useSession((state) => state.profile);
  const avatarId = useMyAvatar();
  const { width: window, gutter } = useLayout();
  const width = Math.min(window - gutter * 2, 560);
  const [title, setTitle] = useState(published?.title ?? collection.title);
  const [description, setDescription] = useState(published?.description ?? '');
  const [interests, setInterests] = useState<readonly string[]>(published?.interests ?? []);
  const [problems, setProblems] = useState<PublishProblems | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const { busy, problem, run, clear } = useAct();

  const touched = () => {
    setProblems(null);
    setSaid(null);
    clear();
  };
  const send = async () => {
    const wrong = checkBeforePublishing({ title, description, interests, wording: collection.wording, items: list.items });
    setProblems(wrong);
    setSaid(null);
    if (wrong) {
      haptic.warned();
      return;
    }
    const result = await run(() => communityActions.publish(collection.id, { title, description, interests: [...interests] }));
    if (!result?.ok) return;
    haptic.slam();
    if (flags.demoBackend) setSaid(published ? 'Updated.' : 'It’s on the shelf.');
    else setSaid(published ? 'Updated. Anyone who opens it now sees this version.' : 'It’s on the shelf. Anyone using Bucket List can find it.');
  };

  const shown: CommunityListSummary = {
    id: published?.id ?? `draft-${collection.id}`,
    title: title.trim() || 'No name yet',
    description, kind: collection.kind, formId: collection.formId, wording: collection.wording,
    itemCount: list.items.length, interests: [...interests], official: false,
    author: { id: profile!.id, username: profile!.username!, displayName: profile!.displayName, avatarId, titleId: profile!.titleId },
    source: null, publishedAt: published?.publishedAt ?? '', savedByYou: true,
  };

  return (
    <>
      <Text style={[styles.title, { marginTop: space.md }]} accessibilityRole="header">{published ? 'On the shelf now' : 'Put it on the shelf'}</Text>
      <Text style={styles.lead}>{published ? 'Change it here, or take it down. Copies people have already taken stay with them.' : 'Anyone using Bucket List will be able to find this list and take a copy.'}</Text>
      {flags.demoBackend ? <Text style={styles.demo}>This is a preview with no server behind it yet, so nobody else can see what you put out.</Text> : null}
      <View style={styles.preview} accessibilityLabel="How it will look on the shelf">
        <Shelves name="draft" lists={[shown]} width={width} onOpen={() => (published ? router.push(listHref(published.id)) : undefined)} noteFor={() => `by ${shown.author!.displayName}`} />
      </View>

      <View style={styles.form}>
        <View style={styles.holes} aria-hidden>{[0, 1, 2].map((hole) => <View key={hole} style={styles.hole} />)}</View>
        <Field label="Name on the tag" value={title} most={LIMITS.listTitle} onChange={(next) => { setTitle(next); touched(); }} problem={problems?.title} />
        <Field label="What is it?" value={description} most={LIMITS.communityDescription} multiline onChange={(next) => { setDescription(next); touched(); }} problem={problems?.description} />
        <Text style={styles.label}>Which drawer?</Text>
        <Text style={styles.small}>Up to three topics.</Text>
        <View style={styles.chips}>
          {INTERESTS.map(({ id, name }) => (
            <Chip
              key={id} label={name} on={interests.includes(id)}
              onPress={() => {
                touched();
                setInterests((now) => (now.includes(id) ? now.filter((one) => one !== id) : now.length < MAX_TOPICS ? [...now, id] : now));
              }}
            />
          ))}
        </View>
        <Wrong text={problems?.interests} />

        <GoesOut items={list.items} count={countLine(list.items.length, collection.wording)} done={collection.wording.done} />
        <Wrong text={problems?.wording} />
        {problems?.items.slice(0, 5).map((line) => <Wrong key={line} text={line} />)}
        {problems && problems.items.length > 5 ? <Wrong text={`And ${problems.items.length - 5} more like that.`} /> : null}

        <View style={styles.signature}>
          <Text style={styles.small}>Signed</Text>
          <Text style={styles.signed}>{shown.author!.displayName} · @{shown.author!.username}</Text>
          <Text style={styles.text}>Your name, username and picture are shown on it, even if your profile is private.</Text>
        </View>

        {said ? <Done>{said}</Done> : null}
        <PublishProblem error={problem} />
        <Wrong text={problems ? 'Not yet: something further up needs another look.' : undefined} />
        <View style={styles.actions}>
          <InkButton label={busy ? 'Putting it out…' : published ? 'Update it' : 'Put it on the shelf'} onPress={() => void send()} />
          {published ? <PencilButton label="See it in the shop" onPress={() => router.push(listHref(published.id))} /> : null}
          {published ? <TakeDown published={published} onGone={() => setSaid('Taken down. The list is still on your desk.')} /> : null}
        </View>
      </View>
    </>
  );
}

/** What the backend refused, in this page's words. */
function PublishProblem({ error }: { error: BackendError | null }) {
  if (error?.kind !== 'invalid') return <ProblemLine error={error} />;
  const { title, description, interests, wording } = error.fields;
  const what = title ? 'The name' : description ? 'The description' : interests ? 'One of the topics' : wording ? 'One of the list’s own words' : 'Something on the list';
  return <Wrong text={`${what} can’t go out as it is. Have another look.`} />;
}

/** Exactly what is copied out, and what stays behind. */
function GoesOut({ items, count, done }: { items: readonly Item[]; count: string; done: string }) {
  const [reading, setReading] = useState(false);
  const [shown, setShown] = useState(60);
  return (
    <View style={styles.split}>
      <Text style={styles.label}>What goes out</Text>
      <Text style={styles.text}>
        The names of all {count}, ticked or not and including any you added, without saying which. Also whatever is printed on each one (its second line, section, tags, facts and place on the map), the list’s style and its own words, such as “{done}”.{items.some((item) => item.details) ? ' Recipes go out too: what goes in, how it is made, how many it serves and how long it takes, but not where you got it.' : ''}
      </Text>
      <TextButton label={reading ? 'Fold it away' : 'Read through it all'} onPress={() => setReading(!reading)} />
      {reading ? (
        <View style={styles.reading}>
          {items.slice(0, shown).map((item) => (
            <Lined key={item.id} style={styles.line} numberOfLines={2}>
              {[item.title, item.subtitle, item.group, ...(item.tags ?? [])].filter(Boolean).join(' · ')}
            </Lined>
          ))}
          {items.length > shown ? <TextButton label={`Show the other ${items.length - shown}`} onPress={() => setShown(items.length)} /> : null}
        </View>
      ) : null}
      <Text style={styles.label}>What stays with you</Text>
      <Text style={styles.text}>Your ticks and their dates, ratings, notes and due dates. Things you add later stay with you too, until you update it here.</Text>
    </View>
  );
}

function TakeDown({ published, onGone }: { published: CommunityListSummary; onGone: () => void }) {
  const [asking, setAsking] = useState(false);
  const { busy, problem, run } = useAct();
  const go = async () => {
    const result = await run(() => communityActions.unpublish(published.id));
    if (!result?.ok) return;
    haptic.thud();
    setAsking(false);
    onGone();
  };
  return (
    <View>
      {asking ? (
        <ConfirmSlip
          question="Take it down?"
          consequence="Nobody new will find it, and its visitors’ book goes with it. Copies people have already taken stay with them. Your own list isn’t touched."
          confirmLabel={busy ? 'Taking it down…' : 'Take it down'} cancelLabel="Leave it out"
          onCancel={() => setAsking(false)} onConfirm={() => void go()}
        />
      ) : <TextButton label="Take it down" destructive onPress={() => setAsking(true)} />}
      <ProblemLine error={problem} />
    </View>
  );
}

function Field({ label, value, most, multiline = false, onChange, problem }: {
  label: string; value: string; most: number; multiline?: boolean; onChange: (text: string) => void; problem?: string;
}) {
  const over = Array.from(value.trim()).length - most;
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={styles.label}>{label}</Text>
      <PencilField
        accessibilityLabel={label} value={value} onChangeText={onChange} multiline={multiline}
        style={[styles.input, multiline && styles.tall]}
      />
      <Text style={[styles.counter, over > 0 && { color: '#B3282D' }]}>{over > 0 ? `${over} too many` : `${-over} left`}</Text>
      <Wrong text={problem} />
    </View>
  );
}

function Wrong({ text }: { text?: string }) {
  return text ? <Text style={styles.wrong} accessibilityRole="alert">{text}</Text> : null;
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontFamily: font.inter.bold, fontSize: size.title, lineHeight: 34, letterSpacing: -0.8, color: colors.ink },
  lead: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: shop.onWall, marginTop: 2, marginBottom: space.lg },
  demo: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: shop.onWall, marginTop: -space.sm, marginBottom: space.lg },
  noteTitle: { fontFamily: font.inter.semibold, fontSize: 19, lineHeight: 25, color: colors.ink },
  preview: { marginBottom: -space.sm },
  form: { backgroundColor: colors.card, borderRadius: 3, padding: 20, paddingTop: 34, boxShadow: '2px 7px 16px rgba(40,62,72,0.3)' },
  holes: { position: 'absolute', top: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-around' },
  hole: { width: 11, height: 11, borderRadius: 6, backgroundColor: shop.groove },
  label: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil },
  input: { minHeight: 46, fontFamily: font.inter.medium, fontSize: 17, lineHeight: 24, color: colors.ink, borderBottomWidth: 1.5, borderBottomColor: colors.ink, paddingVertical: space.sm, paddingHorizontal: 6, marginHorizontal: -6 },
  tall: { minHeight: 82, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end', fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: colors.pencil, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  wrong: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#B3282D', marginTop: 4 },
  split: { marginTop: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.faint, gap: space.xs },
  reading: { borderLeftWidth: 2, borderLeftColor: colors.margin, paddingLeft: space.md, marginBottom: space.md },
  line: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.ink, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.rule },
  signature: { marginTop: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderStyle: 'dashed', borderTopColor: colors.faint },
  signed: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 24, color: colors.ink },
  actions: { gap: space.sm, marginTop: space.lg },
});
