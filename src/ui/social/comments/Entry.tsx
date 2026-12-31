import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { useMyAvatar } from '@/state/myLook';
import type { ShownComment } from '@/state/social';
import { font } from '@/theme/fonts';

import { Avatar } from '../../avatars/Avatar';
import { EDGE, INDENT } from '../../sheets/Sheet';
import { TextButton } from '../../sketch/buttons';
import { Sketch } from '../../sketch/Sketch';
import { colors, minTouch, space } from '../../tokens';
import { isLong, since } from './words';
import { Lined } from '../../Lined';

export type Asked = 'delete' | 'remove' | 'report' | 'block';

/** One comment: whoever wrote it in the margin, what they said on the lines. */
export function CommentEntry({ comment, now, arrived, canBlock, onAsk }: {
  comment: ShownComment;
  now: Date;
  /** Came in while the page was open. */
  arrived: boolean;
  /** Blocking someone needs an account; reporting does not. */
  canBlock: boolean;
  onAsk: (what: Asked) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [whole, setWhole] = useState(false);
  const { author, body, mine, pending } = comment;
  const myAvatar = useMyAvatar();
  const long = isLong(body);
  const when = pending ? 'sending…' : since(comment.createdAt, now);
  const toPerson = () => router.push(`/user/${author.id}` as Href);
  const ask = (what: Asked) => {
    setOpen(false);
    onAsk(what);
  };
  return (
    <Animated.View
      entering={(arrived || pending ? FadeInDown : FadeIn).duration(240).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)}
      style={[styles.entry, pending && { opacity: 0.55 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={mine ? 'Your page' : `${author.displayName}’s page`}
        onPress={() => {
          haptic.tap();
          toPerson();
        }}
        style={styles.face}>
        <Avatar id={mine ? myAvatar : author.avatarId} size={32} />
      </Pressable>
      <View style={styles.head}>
        <View style={styles.names}>
          <View style={styles.who}>
            {arrived ? <Sketch mark="swipe" color={colors.highlighter} seed={author.id.length} style={styles.swipe} /> : null}
            <Lined style={styles.name} numberOfLines={1}>{mine ? 'You' : author.displayName}</Lined>
          </View>
          {/* Anyone can take a look-alike name; nobody else has this one. */}
          {mine ? null : <Lined style={styles.username} numberOfLines={1}>@{author.username}</Lined>}
          <Text style={styles.when}>{when}</Text>
        </View>
        {pending ? <View style={styles.more} /> : (
          <Pressable
            accessibilityRole="button"
            aria-expanded={open}
            accessibilityLabel={mine ? 'What you can do with your comment' : `What you can do about ${author.displayName}’s comment`}
            onPress={() => {
              haptic.tap();
              setOpen(!open);
            }}
            style={({ pressed }) => [styles.more, { opacity: pressed ? 0.4 : 1 }]}>
            <Svg width={20} height={6}><Circle cx={3} cy={3} r={2} fill={colors.pencil} /><Circle cx={10} cy={3.4} r={2} fill={colors.pencil} /><Circle cx={17} cy={2.8} r={2} fill={colors.pencil} /></Svg>
          </Pressable>
        )}
      </View>
      <Lined style={styles.body} numberOfLines={long && !whole ? 6 : undefined} selectable={!pending}>{body}</Lined>
      {long ? <TextButton label={whole ? 'Fold it up' : 'Read the rest'} onPress={() => setWhole(!whole)} /> : null}
      {open ? (
        <View style={styles.actions}>
          {mine ? <TextButton label="Delete it" accessibilityLabel="Delete your comment" destructive onPress={() => ask('delete')} /> : (
            <>
              {comment.canRemove ? <TextButton label="Remove it" accessibilityLabel={`Remove ${author.displayName}’s comment`} destructive onPress={() => ask('remove')} /> : null}
              <TextButton label="Report it" accessibilityLabel={`Report ${author.displayName}’s comment`} destructive onPress={() => ask('report')} />
              {canBlock ? <TextButton label={`Block ${author.displayName}`} destructive onPress={() => ask('block')} /> : null}
            </>
          )}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  entry: { paddingLeft: INDENT, paddingRight: EDGE, paddingBottom: space.md },
  face: { position: 'absolute', left: 0, top: 0, width: minTouch - 2, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center' },
  names: { flex: 1, minHeight: minTouch, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: space.sm, paddingVertical: 4 },
  who: { flexShrink: 1 },
  swipe: { left: -5, right: -5, top: 0, bottom: 0 },
  name: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  username: { flexShrink: 1, fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  when: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: colors.pencil },
  more: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  body: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 23, color: colors.ink, marginTop: -5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
});
