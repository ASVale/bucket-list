import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { InkButton, PencilButton } from '../sketch/buttons';
import { space } from '../tokens';
import { hasServer, pathTo, useFlow } from './flow';
import { PageLink, Small } from './PlainWords';
import { StepPage } from './StepPage';
import { TooYoung } from './TooYoung';

/**
 * Asked before anything is collected, with neither answer favoured. A yes is
 * held in memory and recorded only once there is an account to record it on; a
 * no is not kept at all.
 */
export function AgeStep() {
  const router = useRouter();
  const [young, setYoung] = useState(false);
  const server = hasServer();
  if (young) return <TooYoung onMistake={() => setYoung(false)} />;
  return (
    <StepPage
      heading="Are you 16 or over?"
      lead="You need to be, to have an account. We don’t ask for your date of birth, only this."
      footer={
        <View style={{ gap: space.sm }}>
          <InkButton
            label="Yes, 16 or over"
            onPress={() => {
              useFlow.setState({ ofAge: true });
              router.push(pathTo(server ? 'username' : 'email'));
            }}
          />
          <PencilButton
            label="No, I’m under 16"
            onPress={() => {
              useFlow.setState({ ofAge: false });
              setYoung(true);
            }}
          />
        </View>
      }>
      <Small>
        {server
          ? 'If you’re not, what Google has just told us about you is deleted at once. More on '
          : 'We ask before we take your email address, so that nothing is collected from anyone younger. More on '}
        <PageLink to="privacy-policy">the privacy page</PageLink>.
      </Small>
    </StepPage>
  );
}
