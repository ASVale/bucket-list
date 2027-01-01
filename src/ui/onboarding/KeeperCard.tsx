import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { DEFAULT_TITLE, TITLES } from '@/core/rewards/catalogue/titles';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { BOX_OF, boxes as boxNames, useFlow, type Page } from './flow';
import { InterestSticker } from './InterestSticker';
import { Landing } from './Landing';
import { PencilTick } from './PencilTick';

/** The full-size card, never too shallow for what is written on it. */
export const cardHeight = (width: number) => Math.max(222, Math.round(width * 0.64));

const STOCK = '#F6E8C6';
const PRINT = '#5E4522';

/** As many stickers as the card shows; any more are counted beside them. */
const MOST = 4;

const titles = new Map(TITLES.map((title) => [title.id, title.name]));

/**
 * The card that is filled in during sign-up and is also how far along it is:
 * a name in the person's own hand, a picture stamped on, stickers stuck to it
 * and a row of boxes ticked one by one.
 */
export function KeeperCard({ page, width, small = false }: { page: Page; width: number; small?: boolean }) {
  const { profile, onboarding, account } = useSession(
    useShallow((state) => ({
      profile: state.profile,
      onboarding: state.onboarding,
      account: state.session?.kind === 'account',
    })),
  );
  const flow = useFlow(
    useShallow(({ name, username, avatarId, interests }) => ({ name, username, avatarId, interests })),
  );
  const name = (flow.name ?? profile?.displayName ?? '').trim();
  const username = flow.username ?? profile?.username ?? '';
  const avatarId = flow.avatarId ?? profile?.avatarId ?? null;
  const interests = flow.interests ?? profile?.interests ?? [];
  const title = titles.get(profile?.titleId ?? DEFAULT_TITLE) ?? '';

  const names = boxNames();
  const current = BOX_OF[page];
  // Passed over is not the same as done: it gets a dash, and can be done later.
  const boxes: ('done' | 'passed' | 'open')[] = [
    account ? 'done' : 'open',
    account && onboarding.username && onboarding.age ? 'done' : 'open',
    account && onboarding.avatar ? (profile?.avatarId ? 'done' : 'passed') : 'open',
    account && onboarding.interests ? (profile?.interests.length ? 'done' : 'passed') : 'open',
    account && onboarding.starter ? 'done' : 'open',
  ];

  const pad = small ? 12 : 22;
  const face = small ? 58 : Math.round(width * 0.27);
  const sticker = small ? 31 : 46;
  const shown = interests.slice(0, MOST);
  const more = interests.length - shown.length;
  // Deeper for larger words: the lines written on it are all still there.
  const bigger = grown(useWindowDimensions().fontScale, PLAIN) - 1;
  const height = small ? 116 + Math.round(bigger * 62) : cardHeight(width) + Math.round(bigger * 90);
  // Long names are written smaller, as one would on a real card.
  const room = width - pad * 2 - face - 26;
  const hand = Math.max(small ? 17 : 22, Math.min(small ? 23 : 36, room / (Math.max(name?.length ?? 0, 1) * 0.42)));

  return (
    <View
      accessible
      accessibilityLabel={[
        name ? `Your profile: ${name}` : 'Your profile, not filled in yet',
        username ? `@${username}` : null,
        `Step ${current + 1} of ${names.length}: ${names[current]}`,
        interests.length ? `${interests.length} ${interests.length === 1 ? 'interest' : 'interests'} picked` : null,
      ]
        .filter(Boolean)
        .join('. ')}
      style={[styles.card, small && styles.smallCard, { width, height, padding: pad }]}>
      <View style={[styles.keyline, small && { top: 5, left: 5, right: 5, bottom: 5 }]} />
      <View style={styles.row}>
        <View style={styles.writing}>
          <Text style={[styles.print, small && { fontSize: 11, lineHeight: 14 }]} maxFontSizeMultiplier={PLAIN} numberOfLines={1}>
            Your profile
          </Text>
          <View style={[styles.nameLine, { minHeight: small ? 28 : 46, marginTop: small ? 1 : space.sm }]}>
            <Text
              style={[styles.name, { fontSize: hand, lineHeight: hand * 1.19 }, !name && styles.unwritten]}
              maxFontSizeMultiplier={PLAIN}
              numberOfLines={1}>
              {name || 'name'}
            </Text>
          </View>
          <Text style={[styles.username, !small && { fontSize: 14, lineHeight: 22 }]} maxFontSizeMultiplier={PLAIN} numberOfLines={1}>
            {username ? `@${username}` : '@'}
          </Text>
          {small ? null : (
            <Text style={styles.title} maxFontSizeMultiplier={PLAIN} numberOfLines={1}>
              {title}
            </Text>
          )}
        </View>
        <View style={[styles.frame, { width: face + (small ? 4 : 12), height: face + (small ? 4 : 12) }]}>
          <Sketch mark="box" dashed={!avatarId} color={avatarId ? 'transparent' : '#A98F5F'} strokeWidth={1.2} seed={9} />
          {avatarId ? (
            <Landing key={avatarId} height={small ? 20 : 34} turn={-14} tilt={5} scale={1.7}>
              <Avatar id={avatarId} size={face} ring />
            </Landing>
          ) : (
            <Text style={styles.affix} maxFontSizeMultiplier={PLAIN}>
              {small ? '' : 'picture\nhere'}
            </Text>
          )}
        </View>
      </View>

      <View style={[styles.boxes, { left: pad, bottom: small ? 9 : 18, gap: small ? 4 : 12 }]}>
        {names.map((label, index) => (
          <View key={label} style={styles.boxCell}>
            <View style={{ width: small ? 17 : 24, height: small ? 17 : 24 }}>
              {index === current ? <View style={styles.now} /> : null}
              <Sketch mark="box" color={PRINT} strokeWidth={1.2} seed={index + 11} />
              {boxes[index] === 'done' ? <PencilTick size={small ? 20 : 29} /> : null}
              {boxes[index] === 'passed' ? <View style={styles.dash} /> : null}
            </View>
            {small || bigger > 0 ? null : (
              <Text style={styles.boxLabel} maxFontSizeMultiplier={PLAIN}>
                {label}
              </Text>
            )}
          </View>
        ))}
        {/* Five words will not fit side by side once they are larger: the one being filled in is named. */}
        {small || bigger === 0 ? null : (
          <Text style={[styles.boxLabel, { alignSelf: 'center' }]} maxFontSizeMultiplier={PLAIN}>
            {names[current]}
          </Text>
        )}
      </View>

      {/* Stuck on along the edge: the first few, then how many more there are. */}
      <View style={[styles.stickers, small ? { right: 6, bottom: -7 } : { right: -14, bottom: -29 }]}>
        {shown.map((id, index) => (
          <Landing
            key={id}
            height={small ? -50 : 10}
            turn={-30}
            tilt={((index * 47 + id.length * 13) % 25) - 12}
            scale={1.6}
            style={{ marginLeft: index === 0 ? 0 : -sticker * 0.24 }}>
            <InterestSticker id={id} size={sticker} />
          </Landing>
        ))}
        {more > 0 ? (
          // Put down again at each new number, so that every pick is seen to do something.
          <Landing key={`+${more}`} height={small ? -50 : 10} turn={-30} tilt={4} scale={1.6} style={{ marginLeft: -sticker * 0.16 }}>
            <View style={[styles.more, { minWidth: sticker, height: sticker, borderRadius: sticker / 2 }]}>
              <Text style={[styles.moreCount, !small && { fontSize: 17, lineHeight: 22 }]} maxFontSizeMultiplier={PLAIN}>
                +{more}
              </Text>
            </View>
          </Landing>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: STOCK, borderRadius: 10, boxShadow: '3px 9px 18px rgba(50,40,20,0.28)' },
  smallCard: { borderRadius: 7, boxShadow: '2px 5px 9px rgba(50,40,20,0.25)' },
  keyline: {
    position: 'absolute',
    left: 9,
    right: 9,
    top: 9,
    bottom: 9,
    borderWidth: 1,
    borderColor: '#C0392F',
    borderRadius: 5,
    opacity: 0.55,
  },
  row: { flexDirection: 'row', gap: space.sm },
  writing: { flex: 1, minWidth: 0 },
  print: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 16, color: PRINT },
  nameLine: { justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: '#CDB685' },
  // Room at the end: a browser clips the last stroke of the handwriting.
  name: { fontFamily: font.caveat.bold, color: '#1F3F7A', paddingRight: 6 },
  unwritten: { color: '#B9A071', fontFamily: font.caveat.semibold },
  username: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: PRINT, marginTop: 2 },
  title: { fontFamily: font.inter.semibold, fontSize: 13, lineHeight: 18, color: PRINT },
  frame: { alignItems: 'center', justifyContent: 'center' },
  affix: { fontFamily: font.mono.regular, fontSize: 11, lineHeight: 15, color: '#8C7444', textAlign: 'center' },
  boxes: { position: 'absolute', flexDirection: 'row' },
  boxCell: { alignItems: 'center', gap: 2 },
  now: { ...StyleSheet.absoluteFill, margin: 3, backgroundColor: colors.highlighter },
  dash: { position: 'absolute', left: '28%', right: '28%', top: '46%', height: 2, backgroundColor: PRINT, transform: [{ rotate: '-8deg' }] },
  boxLabel: { fontFamily: font.mono.regular, fontSize: 11, lineHeight: 14, color: PRINT },
  stickers: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  more: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: '#FFFFFF',
    boxShadow: '1px 2px 2px rgba(60,40,20,0.22)',
  },
  moreCount: { fontFamily: font.mono.bold, fontSize: 13, lineHeight: 17, color: PRINT },
});
