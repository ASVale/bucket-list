import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  DEFAULT_PLAN,
  monthlyPaymentsToMatch,
  planById,
  PLANS,
  pounds,
  priceLine,
  PRICES_FINAL,
  type Entitlements,
  type Plan,
  type PlanId,
} from '@/core/entitlements';
import { dayMonth, dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { useEntitlements } from '@/state/entitlements';
import { font } from '@/theme/fonts';

import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { chargeSteps, LEGAL_PLACEHOLDERS, MEMBERSHIP, NOT_ON_SALE, PLAN_NOTES, PLAN_PHRASES } from './copy';
import { CutLine, PencilTick } from './drawings';
import { Body, Heading, Leaf } from './Leaf';
import { PaperSlip, SlipText } from './PaperSlip';

export function usePlanChoice() {
  return useState<PlanId>(() => useEntitlements.getState().interest?.planId ?? DEFAULT_PLAN);
}

function PlanRow({ plan, chosen, onChoose }: { plan: Plan; chosen: boolean; onChoose: () => void }) {
  const note = PLAN_NOTES[plan.id];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${plan.name}, ${priceLine(plan)}. ${note}`}
      aria-checked={chosen}
      onPress={() => {
        haptic.step();
        onChoose();
      }}
      style={({ pressed }) => [styles.plan, pressed && { backgroundColor: colors.paper }]}>
      <View style={styles.box}>
        <Sketch mark="box" seed={plan.name.length} color={colors.ink} />
        {chosen ? <PencilTick size={30} color={colors.ink} /> : null}
      </View>
      <View style={styles.planWords}>
        <View style={styles.planHead}>
          <View>
            {chosen ? <Sketch mark="swipe" color={colors.highlighter} seed={4} style={styles.swipe} /> : null}
            <Text style={styles.planName}>{plan.name}</Text>
          </View>
          <Text style={styles.price}>{priceLine(plan)}</Text>
        </View>
        <Text style={styles.planNote}>{note}</Text>
      </View>
    </Pressable>
  );
}

/** The tear-off form at the back. It takes a name down, never money. */
export function OrderPage({ planId, onChoose }: { planId: PlanId; onChoose: (id: PlanId) => void }) {
  const interest = useEntitlements((state) => state.interest);
  const [slip, setSlip] = useState<'closed' | 'not-on-sale' | 'noted'>('closed');
  const plan = planById(planId);
  const close = () => setSlip('closed');
  return (
    <Leaf>
      <CutLine />
      <View style={{ height: space.lg }} />
      <Heading>Order form</Heading>
      <Body>
        Not on sale yet.{PRICES_FINAL ? '' : ' These are the prices we have in mind, and they may change.'}
      </Body>
      <View accessibilityRole="radiogroup" accessibilityLabel="Plans" style={styles.plans}>
        {PLANS.map((option) => (
          <PlanRow key={option.id} plan={option} chosen={option.id === planId} onChoose={() => onChoose(option.id)} />
        ))}
      </View>
      {planId === 'annual' ? (
        <Text style={styles.sum}>
          A year costs less than {monthlyPaymentsToMatch(plan)} months at {pounds(planById('monthly').pence)}.
        </Text>
      ) : null}
      <InkButton
        label={`Choose ${PLAN_PHRASES[planId]}`}
        accessibilityLabel={`Choose ${PLAN_PHRASES[planId]}, ${priceLine(plan)}. Not on sale yet, nothing will be charged`}
        onPress={() => setSlip('not-on-sale')}
        style={styles.choose}
      />
      {interest ? (
        <View style={styles.interest}>
          <Text style={styles.interestText}>
            Noted on {dayMonth(interest.at)}: you’d like to know when {MEMBERSHIP} opens (
            {PLAN_PHRASES[interest.planId]}).
          </Text>
          <TextButton
            label="Rub that out"
            accessibilityLabel="Remove the note that you would like to know when membership opens"
            onPress={() => useEntitlements.getState().forgetInterest()}
          />
        </View>
      ) : null}

      <PaperSlip
        visible={slip !== 'closed'}
        onClose={close}
        title={slip === 'noted' ? 'Noted' : NOT_ON_SALE.title}>
        {slip === 'noted' ? (
          <>
            <SlipText>
              The note is kept on this device and sent to no one, so we can’t email you. Look for it here, on the order
              form.
            </SlipText>
            <InkButton label="Done" onPress={close} style={{ marginTop: space.xl }} />
          </>
        ) : (
          <>
            <SlipText>{NOT_ON_SALE.body}</SlipText>
            <SlipText>
              You picked {PLAN_PHRASES[planId]}, planned at {priceLine(plan)}.
            </SlipText>
            <View style={styles.slipButtons}>
              <InkButton
                label="Tell me when it opens"
                onPress={() => {
                  useEntitlements.getState().recordInterest(planId);
                  haptic.thud();
                  setSlip('noted');
                }}
              />
              <PencilButton label="Back to the catalogue" onPress={close} />
            </View>
          </>
        )}
      </PaperSlip>
    </Leaf>
  );
}

/** What would be charged when, what is still to be written, and the links. */
export function TermsPage({ planId }: { planId: PlanId }) {
  const missing = LEGAL_PLACEHOLDERS.filter((entry) => entry.text === null).map((entry) => entry.subject);
  return (
    <Leaf>
      <Heading>What you’d pay, and when</Heading>
      <Body>For {PLAN_PHRASES[planId]}, once it’s on sale:</Body>
      <View style={styles.steps}>
        {chargeSteps(planId).map((step) => (
          <View key={step.when} style={styles.step} accessible>
            <View style={styles.dot} />
            <Text style={styles.when}>{step.when}</Text>
            <Text style={styles.what}>{step.what}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.small}>
        Deleting your account does not cancel an App Store subscription. You’d do that in the App Store.
      </Text>
      {LEGAL_PLACEHOLDERS.filter((entry) => entry.text !== null).map((entry) => (
        <Text key={entry.id} style={styles.small}>
          {entry.text}
        </Text>
      ))}
      {missing.length > 0 ? (
        <View style={styles.missing}>
          <Sketch mark="box" dashed color={colors.pencil} seed={7} />
          <Text style={styles.missingTitle}>Still to be written</Text>
          <Text style={styles.missingText}>
            Before anything is sold, this page will also set out {missing.slice(0, -1).join(', ')} and{' '}
            {missing[missing.length - 1]}.
          </Text>
        </View>
      ) : null}
      <Links />
    </Leaf>
  );
}

function Links() {
  const router = useRouter();
  const [restoring, setRestoring] = useState(false);
  return (
    <View style={styles.links}>
      <TextButton label="Restore purchases" onPress={() => setRestoring(true)} />
      <TextButton label="Terms" onPress={() => router.push('/settings/terms' as Href)} />
      <TextButton label="Privacy policy" onPress={() => router.push('/settings/privacy-policy' as Href)} />
      <PaperSlip visible={restoring} onClose={() => setRestoring(false)} title="Nothing to restore">
        <SlipText>
          Membership has not gone on sale, so there are no purchases to look for. Once it has, this button will find
          yours on a new phone or iPad.
        </SlipText>
        <PencilButton label="Close" onPress={() => setRestoring(false)} style={{ marginTop: space.xl }} />
      </PaperSlip>
    </View>
  );
}

/** Takes the order form's place for someone who has a card already. */
export function YourMembershipPage({ entitlements }: { entitlements: Entitlements }) {
  const preview = entitlements.source === 'preview';
  const two = entitlements.tier === 'for-two';
  return (
    <Leaf>
      <Heading>{preview ? 'You’re trying it on' : 'Your membership'}</Heading>
      <Body>
        {preview
          ? `A preview, switched on from the developer page on ${dayMonthYear(entitlements.since ?? undefined)}. Nothing was bought and nothing will be charged.`
          : `You’ve had ${MEMBERSHIP} since ${dayMonthYear(entitlements.since ?? undefined)}. Thank you.`}
      </Body>
      {two ? (
        <Body>
          {entitlements.source === 'partner'
            ? 'You have the second seat on someone else’s plan. They look after the payments.'
            : 'It covers you and one other person. Naming them comes with the plan for two, which isn’t open yet.'}
        </Body>
      ) : null}
      {preview ? (
        <PencilButton
          label="Stop the preview"
          onPress={() => useEntitlements.getState().setPreview('free')}
          style={{ marginTop: space.xl }}
        />
      ) : entitlements.source === 'purchase' ? (
        <Body>To change plan or cancel, open your subscriptions in the App Store. You keep the set until the time you’ve paid for runs out.</Body>
      ) : null}
      <Links />
    </Leaf>
  );
}

/** While the saved tier is being read: the form is there, not yet filled in. */
export function WaitingPage() {
  return (
    <Leaf>
      <Heading>Looking for your card</Heading>
      <Body>One moment.</Body>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.plans}>
        {[0, 1, 2, 3].map((row) => (
          <View key={row} style={styles.plan}>
            <View style={styles.box}>
              <Sketch mark="box" seed={row + 5} dashed color={colors.faint} />
            </View>
            <View style={[styles.blank, { width: `${64 - row * 9}%` }]} />
          </View>
        ))}
      </View>
    </Leaf>
  );
}

const styles = StyleSheet.create({
  plans: { marginTop: space.lg, borderTopWidth: 2, borderTopColor: colors.ink },
  plan: {
    flexDirection: 'row',
    gap: space.md,
    paddingVertical: 14,
    minHeight: minTouch,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  box: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  planWords: { flex: 1 },
  planHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.md },
  swipe: { left: -5, right: -6, top: 3, bottom: 1 },
  planName: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 28, color: colors.ink },
  price: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 28, letterSpacing: -0.4, color: colors.ink },
  planNote: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5C584F' },
  sum: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.ink, marginTop: space.lg },
  choose: { marginTop: space.lg },
  interest: { marginTop: space.lg },
  interestText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
  slipButtons: { gap: space.sm, marginTop: space.xl },
  steps: { marginTop: space.xl, borderLeftWidth: 1.5, borderLeftColor: colors.ink, marginLeft: 7 },
  step: { paddingLeft: 22, paddingBottom: space.xl },
  dot: {
    position: 'absolute',
    left: -7.5,
    top: 5,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.highlighter,
  },
  when: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 23, color: colors.ink },
  what: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: '#4A463D' },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 21, color: '#5C584F' },
  missing: { padding: space.lg, marginTop: space.xl },
  missingTitle: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  missingText: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 21, color: '#5C584F', marginTop: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, marginTop: space.lg },
  blank: { height: 14, marginTop: 9, backgroundColor: colors.rule },
});
