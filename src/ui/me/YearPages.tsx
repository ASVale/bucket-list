/** The pages of the year in review. Each arrives when it is turned to. */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeInUp, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { badgeById, type Moment, type YearReview } from '@/core/rewards';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { Award, Badge } from '../rewards/art';
import { CellLabel, FELT, Tray } from '../rewards/Tray';
import { count, inWords, longDate, monthName, shortDate } from '../rewards/words';
import { Sketch } from '../sketch/Sketch';
import { PencilTick } from '../social/bits';
import { useLarger, wholeWords } from '../shell/larger';
import { colors, space } from '../tokens';
import { YearCover } from './YearCover';

export interface PageProps {
  review: YearReview;
  /** What there is to write on. */
  width: number;
  height: number;
  /** What to call the reader on the cover. */
  name: string;
}

export interface StoryPage {
  id: string;
  /** Read out with the page number. */
  label: string;
  paper: string;
  Page: (props: PageProps) => ReactNode;
}

const rise = (delay: number) => FadeInDown.delay(delay).duration(420).easing(Easing.bezier(0.215, 0.61, 0.355, 1)).reduceMotion(ReduceMotion.System);
const land = (delay: number) => ZoomIn.delay(delay).duration(260).easing(Easing.bezier(0.25, 1.5, 0.5, 1)).reduceMotion(ReduceMotion.System);
const appear = (delay: number) => FadeIn.delay(delay).duration(400).reduceMotion(ReduceMotion.System);
const dayOnly = (at: number) => longDate(at).replace(/ \d+$/, '');

function Big({ children }: { children: string }) {
  const { size: layout, width } = useLayout();
  const { k } = useLarger();
  const usual = layout === 'regular' ? 54 : 38;
  const size = k > 1 ? Math.max(usual, wholeWords(children, usual * k, Math.min(760, width - (layout === 'regular' ? 232 : 44)), 0.58)) : usual;
  return (
    <Animated.Text entering={rise(60)} accessibilityRole="header" allowFontScaling={false} style={[styles.big, { fontSize: size, lineHeight: size * 1.12 }]}>
      {children}
    </Animated.Text>
  );
}

function Cover({ review, width, height, name }: PageProps) {
  const cover = Math.min(width * 0.68, height * 0.5, 330);
  return (
    <View style={styles.middle}>
      <Animated.View entering={FadeInUp.duration(600).easing(Easing.bezier(0.215, 0.61, 0.355, 1)).reduceMotion(ReduceMotion.System)}>
        <View style={{ transform: [{ rotate: '-3deg' }] }}><YearCover year={review.year} width={cover} /></View>
      </Animated.View>
      <Animated.Text entering={appear(500)} style={styles.belongs}>{name ? `kept by ${name}` : 'kept by you'}</Animated.Text>
    </View>
  );
}

/** Five-bar gates, the way anyone counts on paper. */
function Tally({ total, width, room, ink }: { total: number; width: number; room: number; ink: string }) {
  const needed = Math.ceil(total / 5);
  const holds = (size: number) => Math.max(1, Math.floor((width + 4) / (size + 4))) * Math.max(1, Math.floor((room + 4) / (size + 4)));
  // As large as they can be with every one of them there: it is a count.
  let gate = 46;
  while (gate > 16 && holds(gate) < needed) gate -= 1;
  const gates = Math.min(needed, holds(gate));
  return (
    <View style={styles.tally} aria-hidden>
      {Array.from({ length: gates }, (_, i) => {
        const marks = i === needed - 1 ? total - i * 5 : 5;
        let d = '';
        for (let k = 0; k < Math.min(4, marks); k++) d += `M${7 + k * 8.4 + ((i * 7 + k * 3) % 3) - 1} ${5 + ((i + k) % 3)}L${6 + k * 8.4 + ((i + k * 5) % 3)} ${35 - ((i * 3 + k) % 3)}`;
        if (marks === 5) d += `M1 ${29 + (i % 3)}L38 ${9 + ((i * 2) % 4)}`;
        return (
          <Animated.View key={i} entering={appear(350 + Math.min(i, 40) * 28)}>
            <Svg width={gate} height={gate} viewBox="0 0 40 40"><Path d={d} stroke={ink} strokeWidth={2.6} strokeLinecap="round" fill="none" /></Svg>
          </Animated.View>
        );
      })}
      {gates < needed ? <Text style={styles.andOn}>and so on</Text> : null}
    </View>
  );
}

function Count({ review, width, height }: PageProps) {
  const { total, year, previousTotal, activeWeeks, busiestDay } = review;
  const size = Math.min(width * 0.44, height * 0.26, 210);
  return (
    <View style={styles.page}>
      <Text style={styles.lead}>In {year} you did</Text>
      <Animated.Text entering={land(120)} accessibilityRole="header" allowFontScaling={false} style={[styles.number, { fontSize: size, lineHeight: size * 1.05 }]}>
        {total.toLocaleString('en-GB')}
      </Animated.Text>
      <Text style={styles.lead}>{total === 1 ? 'thing on your lists.' : 'things on your lists.'}</Text>
      <View style={styles.tallyRoom}><Tally total={total} width={width} room={height * 0.32} ink="#1F3F7A" /></View>
      <Animated.Text entering={rise(900)} style={styles.after}>
        {[
          activeWeeks > 1 ? `There was something in ${count(activeWeeks, 'week')} of it.` : '',
          busiestDay ? `The fullest day was ${dayOnly(busiestDay.at)}, with ${inWords(busiestDay.done).toLowerCase()}.` : '',
          previousTotal > 0 ? `The year before had ${previousTotal.toLocaleString('en-GB')}.` : '',
        ].filter(Boolean).join(' ')}
      </Animated.Text>
    </View>
  );
}

const DOTS = ['#C93A3F', '#2F5D9B', '#2F7D5B', '#E0793A', '#7E3560'] as const;

function Months({ review, width, height }: PageProps) {
  const { byMonth, busiestMonth } = review;
  const more = 18 * (useLarger().k - 1);
  const across = width > 520 ? 4 : 3;
  const gap = 10;
  const cell = Math.floor((width - gap * (across - 1)) / across);
  const rows = 12 / across;
  const tall = Math.max(64, Math.min(cell * 1.12, (height - 150 - gap * rows) / rows));
  const most = Math.max(...byMonth, 1);
  // Every month's dots are the same size, so the months can be compared by eye:
  // the largest that still lets the fullest month fit.
  const holds = (dot: number) => Math.floor((cell - 13) / (dot + 3)) * Math.floor((tall - 33) / (dot + 3));
  let dot = 30;
  while (dot > 5 && holds(dot) < most) dot -= 1;
  const steady = byMonth.filter((done) => done === most).length > 1;
  return (
    <View style={styles.page}>
      <Big>{steady || !busiestMonth ? 'A bit at a time' : `${monthName(busiestMonth)} was the busy one`}</Big>
      <View style={[styles.months, { gap }]}>
        {byMonth.map((done, index) => (
          <Animated.View
            key={index}
            entering={rise(160 + index * 45)}
            accessible
            accessibilityLabel={`${monthName(index + 1)}: ${done}`}
            style={[styles.month, { width: cell, height: tall + more }, !steady && done === most && styles.monthTop]}>
            <View style={styles.monthHead}>
              <Text style={styles.monthName} maxFontSizeMultiplier={PLAIN}>{monthName(index + 1).slice(0, 3)}</Text>
              <Text style={styles.monthCount} maxFontSizeMultiplier={PLAIN}>{done || ''}</Text>
            </View>
            <View style={styles.dots}>
              {Array.from({ length: Math.min(done, Math.max(1, holds(dot))) }, (_, k) => (
                <View key={k} style={{ width: dot, height: dot, borderRadius: dot, backgroundColor: DOTS[index % DOTS.length] }} />
              ))}
            </View>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

function Best({ review, height }: PageProps) {
  const { k, big, lines } = useLarger();
  const list = review.bestRated.slice(0, height < 480 ? 4 : 5);
  return (
    <View style={styles.page}>
      <Text style={styles.lead}>The best of it was</Text>
      <Big>{list[0].title}</Big>
      <View style={styles.tickets}>
        {list.map((moment, index) => {
          const text = (
              <View style={big ? styles.ticketFull : styles.ticketText}>
                <Text style={styles.ticketTitle} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>{moment.title}</Text>
                <Text style={styles.ticketList} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{moment.listTitle}, {shortDate(moment.at, new Date(review.year, 6))}</Text>
              </View>
          );
          return (
          <Animated.View key={`${moment.collectionId}${moment.itemId}`} entering={rise(280 + index * 110)}>
            <View style={[styles.ticket, big && styles.ticketTall, { transform: [{ rotate: `${[-0.8, 0.6, -0.4, 0.7, -0.5][index]}deg` }] }]}>
              <Text style={[styles.place, { width: 18 * k }]} maxFontSizeMultiplier={PLAIN}>{index + 1}</Text>
              {big ? null : text}
              {moment.score === undefined ? null : (
                <View style={[styles.score, { width: 46 * k, height: 40 * k }]}>
                  <Sketch mark="ring" color="#C93A3F" seed={index + 3} strokeWidth={2} drawAfter={500 + index * 110} />
                  <Text style={styles.scoreText} maxFontSizeMultiplier={PLAIN}>{moment.score === 10 ? '10' : moment.score.toFixed(1)}</Text>
                </View>
              )}
              {big ? text : null}
            </View>
          </Animated.View>
          );
        })}
      </View>
      {review.loved > 0 ? <Animated.Text entering={rise(900)} style={styles.after}>You loved {review.loved} of the {review.rated} you rated.</Animated.Text> : null}
    </View>
  );
}

function listsHeading({ byList }: YearReview): string {
  const finished = byList.filter(({ finishedThisYear }) => finishedThisYear);
  if (finished.length === 1) return `You finished ${finished[0].title}`;
  if (finished.length > 1) return `You finished ${inWords(finished.length).toLowerCase()} lists`;
  return byList.length === 1 ? 'It all went on one list' : `Spread over ${inWords(byList.length).toLowerCase()} lists`;
}

function Lists({ review, height }: PageProps) {
  const { lines } = useLarger();
  const shown = review.byList.slice(0, Math.max(3, Math.min(8, Math.floor((height - 170) / 58))));
  const rest = review.byList.length - shown.length;
  return (
    <View style={styles.page}>
      <Big>{listsHeading(review)}</Big>
      <View style={styles.lists}>
        {shown.map(({ collectionId, title, done, startedThisYear, finishedThisYear }, index) => (
          <Animated.View key={collectionId} entering={rise(180 + index * 70)} style={styles.listRow}>
            <View style={styles.listText}>
              <Text style={styles.listTitle} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{title}</Text>
              {finishedThisYear || startedThisYear ? (
                <Text style={[styles.listNote, finishedThisYear && styles.finished]} maxFontSizeMultiplier={PLAIN}>{finishedThisYear ? 'finished' : 'new this year'}</Text>
              ) : null}
            </View>
            {finishedThisYear ? <PencilTick size={26} /> : null}
            <Text style={styles.listDone} maxFontSizeMultiplier={PLAIN}>{done}</Text>
          </Animated.View>
        ))}
      </View>
      {rest > 0 ? <Text style={styles.after}>And {count(rest, 'other list')}.</Text> : null}
    </View>
  );
}

function Records({ review, width, height }: PageProps) {
  const two = width > 560;
  const { big, lines } = useLarger();
  const most = two ? 8 : Math.max(3, Math.min(6, Math.floor((height - 130) / 92)));
  return (
    <View style={styles.page}>
      <Big>For the record</Big>
      <View style={[styles.records, two && styles.recordsTwo]}>
        {review.superlatives.slice(0, most).map((one, index) => (
          <Animated.View key={one.id} entering={rise(180 + index * 90)} style={[styles.record, big && styles.recordTall, two && { width: (width - 16) / 2 }]}>
            <View style={big ? styles.recordOver : styles.recordText}>
              <Text style={styles.recordLabel} maxFontSizeMultiplier={PLAIN}>{one.label}</Text>
              <Text style={styles.recordTitle} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>{one.title}</Text>
            </View>
            <Text style={styles.recordValue} maxFontSizeMultiplier={PLAIN}>{one.display}</Text>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

function Luggage({ heading, moment, tilt, delay }: { heading: string; moment: Moment; tilt: number; delay: number }) {
  const { lines } = useLarger();
  return (
    <Animated.View entering={rise(delay)} style={styles.luggageRoom}>
      <View style={[styles.luggage, { transform: [{ rotate: `${tilt}deg` }] }]}>
        <View style={styles.eyelet}><View style={styles.hole} /></View>
        <View style={styles.luggageText}>
          <Text style={styles.luggageHead} maxFontSizeMultiplier={PLAIN}>{heading}, {dayOnly(moment.at)}</Text>
          <Text style={styles.luggageTitle} numberOfLines={lines(3)} maxFontSizeMultiplier={PLAIN}>{moment.title}</Text>
          <Text style={styles.luggageList} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{moment.listTitle}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

function Ends({ review, width }: PageProps) {
  const side = width > 620;
  const { first, last, year } = review;
  const over = new Date().getFullYear() > year;
  return (
    <View style={styles.page}>
      <Big>{over ? 'How it began and ended' : 'From the first to the latest'}</Big>
      <View style={[styles.ends, side && styles.endsSide]}>
        {first ? <Luggage heading="First" moment={first} tilt={-2} delay={200} /> : null}
        <Svg width={60} height={64} style={[styles.string, side && { transform: [{ rotate: '90deg' }], marginHorizontal: -12 }]}><Path d="M30 0Q8 18 30 32T30 64" fill="none" stroke="#8A7142" strokeWidth={2} /></Svg>
        {last ? <Luggage heading={over ? 'Last' : 'Latest'} moment={last} tilt={1.6} delay={420} /> : null}
      </View>
    </View>
  );
}

function Badges({ review, width, height }: PageProps) {
  const { big } = useLarger();
  const across = (width > 620 ? 6 : width > 440 ? 4 : 3) - (big ? (width > 620 ? 3 : 1) : 0);
  const rows = Math.max(1, Math.min(4, Math.floor((height - 170) / 142)));
  const shown = review.unlocks.slice(0, across * rows);
  const rest = review.unlocks.length - shown.length;
  const lines = Array.from({ length: Math.ceil(shown.length / across) }, (_, i) => shown.slice(i * across, (i + 1) * across));
  return (
    <View style={styles.page}>
      <Big>{`${count(review.unlocks.length, 'thing')} for the cabinet`}</Big>
      <View style={styles.tray}>
        {lines.map((line, row) => (
          <Tray key={row} felt={FELT.finishing} first={row === 0} last={row === lines.length - 1}>
            {Array.from({ length: across }, (_, index) => {
              const unlock = line[index];
              return (
                <View key={index} style={[styles.cell, index > 0 && styles.divider, row > 0 && styles.shelf]}>
                  {unlock ? (
                    <>
                      <Animated.View entering={land(240 + (row * across + index) * 80)}>
                        {unlock.kind === 'award' ? <Award id={unlock.refId} size={74} /> : <Badge id={unlock.refId} tier={unlock.tier ?? 1} size={74} />}
                      </Animated.View>
                      <CellLabel room={(width - 20) / across - 10}>{badgeById(unlock.refId)?.name ?? unlock.name}</CellLabel>
                    </>
                  ) : null}
                </View>
              );
            })}
          </Tray>
        ))}
      </View>
      {rest > 0 ? <Text style={styles.after}>And {inWords(rest).toLowerCase()} more.</Text> : null}
    </View>
  );
}

function Quiet({ review }: PageProps) {
  const { total, year, bestRated, first } = review;
  return (
    <View style={styles.page}>
      <Big>{total === 0 ? 'A clean page' : `${inWords(total)} so far`}</Big>
      <Text style={styles.quiet}>
        {total === 0
          ? `Nothing from ${year} is written down yet. Tick something off and it goes in here, with the date and what you thought of it.`
          : `${total === 1 ? 'It is' : 'They are'} in the book. The more you do, the more there is to read back.`}
      </Text>
      <View style={styles.ends}>{first ? <Luggage heading="First" moment={first} tilt={-1.5} delay={240} /> : null}</View>
      {bestRated[0] && bestRated[0].itemId !== first?.itemId ? <Text style={styles.after}>The best so far: {bestRated[0].title}.</Text> : null}
    </View>
  );
}

/** Only the pages there is something to put on. */
export function pagesFor(review: YearReview): StoryPage[] {
  const cover: StoryPage = { id: 'cover', label: 'Cover', paper: '#C9D9B6', Page: Cover };
  const inside: (StoryPage | false)[] =
    review.total < 3
      ? [{ id: 'quiet', label: 'So far', paper: '#F3E7C4', Page: Quiet }]
      : [
          { id: 'count', label: 'How many', paper: '#F3E7C4', Page: Count },
          { id: 'months', label: 'Month by month', paper: '#CFE0E6', Page: Months },
          review.bestRated.length > 1 && { id: 'best', label: 'The best', paper: '#F1C9C0', Page: Best },
          { id: 'lists', label: 'Your lists', paper: '#E4DCEB', Page: Lists },
          review.superlatives.length > 1 && { id: 'records', label: 'Records', paper: '#F4D79B', Page: Records },
          review.first !== null && { id: 'ends', label: 'First and last', paper: '#CBE0D2', Page: Ends },
        ];
  const badges: StoryPage | false = review.unlocks.length > 0 && { id: 'badges', label: 'The cabinet', paper: '#E3C7CB', Page: Badges };
  return [cover, ...inside, badges].filter((page): page is StoryPage => page !== false);
}

const styles = StyleSheet.create({
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  belongs: { fontFamily: font.caveat.semibold, fontSize: 30, lineHeight: 38, color: '#1F4D43', textAlign: 'center' },
  page: { flexGrow: 1, justifyContent: 'center' },
  lead: { fontFamily: font.inter.medium, fontSize: 20, lineHeight: 27, color: colors.ink },
  big: { fontFamily: font.inter.bold, letterSpacing: -1.2, color: colors.ink },
  number: { fontFamily: font.inter.bold, letterSpacing: -7, color: colors.ink, marginLeft: -4 },
  tallyRoom: { marginTop: space.xl },
  tally: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  andOn: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 18, color: '#4A4436' },
  after: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: '#3E3A33', marginTop: space.lg },
  months: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.xl },
  month: { backgroundColor: colors.card, borderRadius: 2, padding: 6, overflow: 'hidden', boxShadow: '1px 2px 5px rgba(30,50,60,0.18)' },
  monthTop: { backgroundColor: '#FFF1A6' },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.rule, marginBottom: 5 },
  monthName: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: '#5E594F' },
  monthCount: { fontFamily: font.mono.bold, fontSize: 13, lineHeight: 18, color: colors.ink },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  tickets: { marginTop: space.xl, gap: 9 },
  ticket: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: 3, paddingVertical: 10, paddingHorizontal: space.md, boxShadow: '1px 3px 7px rgba(90,40,30,0.2)' },
  place: { fontFamily: font.mono.bold, fontSize: 17, color: '#A33A2E' },
  // Larger: the title has a line of its own, under the place and the score.
  ticketTall: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 2 },
  ticketFull: { width: '100%' },
  ticketText: { flex: 1, minWidth: 0 },
  ticketTitle: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 21, color: colors.ink },
  ticketList: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  score: { alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontFamily: font.mono.bold, fontSize: 16, color: colors.ink },
  lists: { marginTop: space.lg },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: 'rgba(60,40,80,0.22)' },
  listText: { flex: 1, minWidth: 0 },
  listTitle: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  listNote: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 17, color: '#5A4C66' },
  finished: { color: '#1F6446' },
  listDone: { fontFamily: font.mono.bold, fontSize: 22, color: colors.ink },
  records: { marginTop: space.xl, gap: 10 },
  recordsTwo: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  record: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: 2, paddingVertical: 11, paddingHorizontal: space.md, boxShadow: '1px 3px 7px rgba(90,60,10,0.2)' },
  // Larger: the figure under the words.
  recordTall: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  recordOver: { alignSelf: 'stretch' },
  recordText: { flex: 1, minWidth: 0 },
  recordLabel: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  recordTitle: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, color: colors.ink },
  recordValue: { fontFamily: font.mono.bold, fontSize: 18, lineHeight: 24, color: '#8A4A0C' },
  ends: { marginTop: space.xl },
  endsSide: { flexDirection: 'row', alignItems: 'center', marginTop: 44 },
  luggageRoom: { flexShrink: 1 },
  string: { alignSelf: 'center', marginVertical: -8 },
  luggage: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: '#EBCF97', borderTopLeftRadius: 26, borderBottomLeftRadius: 26, borderTopRightRadius: 4, borderBottomRightRadius: 4, padding: space.lg, maxWidth: 460, boxShadow: '2px 5px 11px rgba(40,50,30,0.25)' },
  eyelet: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#B4433A', alignItems: 'center', justifyContent: 'center' },
  hole: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#CBE0D2' },
  luggageText: { flex: 1, minWidth: 0 },
  luggageHead: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 18, color: '#5E4522' },
  luggageTitle: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 25, letterSpacing: -0.3, color: colors.ink },
  luggageList: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5E4522' },
  tray: { marginTop: space.xl },
  cell: { flex: 1, minHeight: 126, alignItems: 'center', paddingTop: 10, paddingBottom: 9, paddingHorizontal: 3 },
  divider: { borderLeftWidth: 4, borderLeftColor: '#8A5C33' },
  shelf: { borderTopWidth: 5, borderTopColor: '#8A5C33' },
  quiet: { fontFamily: font.inter.regular, fontSize: 18, lineHeight: 27, color: colors.ink, marginTop: space.md },
});
