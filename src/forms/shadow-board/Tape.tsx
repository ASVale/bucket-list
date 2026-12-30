import { memo } from 'react';
import { View } from 'react-native';

import { Drawn } from './Drawn';
import { tapeSheet } from './draw/board';
import { hashOf } from './seed';

/** Room round the strip for its torn ends and its shadow, as on the sheet. */
const PAD = 6;
const FLIPPED = { transform: [{ scaleX: -1 }] };

/**
 * A strip of masking tape of any length up to `longest`. Two strips are painted,
 * as long as the longest: a shorter one is an end of one and the other end of
 * the same, meeting in the middle, where the crinkles run across the tape and
 * hide the join. Turned round, two make four.
 */
export const Tape = memo(function Tape({ id, w, h, longest }: { id: string; w: number; h: number; longest: number }) {
  const kind = hashOf(id) % 4;
  const long = Math.round(Math.max(w, longest));
  const sheet = tapeSheet(long, h, kind % 2);
  const middle = Math.round(w / 2);
  const tall = h + PAD * 2;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h }, kind > 1 && FLIPPED]}>
      {long - w < 1 ? <Drawn sheet={sheet} /> : (
        <>
          <View style={{ position: 'absolute', overflow: 'hidden', left: middle, top: -PAD, width: w - middle + PAD, height: tall }}>
            <Drawn sheet={sheet} x={w - middle - long} y={PAD} />
          </View>
          {/* A point over the other half, so that no line shows between them when it hangs askew. */}
          <View style={{ position: 'absolute', overflow: 'hidden', left: -PAD, top: -PAD, width: middle + 1 + PAD, height: tall }}>
            <Drawn sheet={sheet} x={PAD} y={PAD} />
          </View>
        </>
      )}
    </View>
  );
});
