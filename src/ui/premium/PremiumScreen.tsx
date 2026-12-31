import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FREE, isMember, type Entitlements } from '@/core/entitlements';
import { useEntitlements } from '@/state/entitlements';

import { DeskPaper } from '../launcher/DeskPaper';
import { useLayout } from '../layout';
import { PencilButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { Cover } from './Cover';
import { Spread } from './Leaf';
import { OrderPage, TermsPage, usePlanChoice, WaitingPage, YourMembershipPage } from './OrderForm';
import { ComparisonPage, FreePage, YearPage } from './PlainPages';
import { PlatesPage, StudioPage, TryOnPage } from './StylePages';

const PAGE_PADDING = space.xl * 2;

export interface PremiumScreenProps {
  /** Development only: draw a state that cannot be reached yet. */
  pretend?: Entitlements | 'loading';
}

/** The membership, as a stapled collector's catalogue lying on the desk. */
export function PremiumScreen({ pretend }: PremiumScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const saved = useEntitlements((state) => state.entitlements);
  const hydrated = useEntitlements((state) => state.hydrated);
  const [planId, choosePlan] = usePlanChoice();
  const scroller = useRef<ScrollViewInstance>(null);
  const orderAt = useRef(0);

  const loading = pretend === 'loading' || !hydrated;
  const entitlements = loading ? FREE : (pretend ?? saved);
  const member = isMember(entitlements);

  const open = layout.size === 'regular';
  const book = Math.min(layout.width - layout.gutter * 2, open ? 1080 : 480);
  const page = open ? book / 2 : book;
  const text = page - PAGE_PADDING;

  return (
    <View style={styles.desk}>
      <StatusBar style="dark" />
      <DeskPaper />
      <View style={[styles.bar, { paddingTop: insets.top + space.xs, paddingHorizontal: layout.gutter }]}>
        <PencilButton
          label="Close"
          accessibilityLabel="Close the membership catalogue"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.close}
        />
        <TextButton
          label={member ? 'Your membership' : 'Skip to the order form'}
          onPress={() => scroller.current?.scrollTo({ y: orderAt.current - space.lg, animated: true })}
        />
      </View>
      <ScrollView
        ref={scroller}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', paddingTop: space.sm, paddingBottom: insets.bottom + space.xxxl }}>
        <View style={{ width: book, gap: open ? 34 : 14 }}>
          <Spread
            open={open}
            left={<Cover width={page} entitlements={entitlements} />}
            right={<FreePage open={open} />}
          />
          <Spread
            open={open}
            left={
              <View style={styles.pair}>
                <TryOnPage width={text} stage={open ? 350 : 316} />
                {open ? <StudioPage width={text} /> : null}
              </View>
            }
            right={
              <View style={styles.pair}>
                <PlatesPage width={text} columns={2} />
                {open ? null : <StudioPage width={text} />}
              </View>
            }
          />
          <Spread open={open} left={<YearPage width={text} />} right={<ComparisonPage />} />
          <View onLayout={(event) => (orderAt.current = event.nativeEvent.layout.y)}>
            {loading ? (
              <WaitingPage />
            ) : member ? (
              <YourMembershipPage entitlements={entitlements} />
            ) : (
              <Spread
                open={open}
                left={<OrderPage planId={planId} onChoose={choosePlan} />}
                right={<TermsPage planId={planId} />}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.paper },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingBottom: space.xs },
  close: { minHeight: 44, paddingVertical: space.sm, paddingHorizontal: space.md },
  pair: { flexGrow: 1 },
});
