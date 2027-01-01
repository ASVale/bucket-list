/** The backend with a server, as the app uses it. `SupabaseBackend.ts` is what it is made of. */
import { AppState } from 'react-native';

import type { ServerConfig } from '@/config/server';
import * as sync from '@/services/sync';

import { officialIndex } from '../local/community';
import { storeLists } from '../local/lists';
import { LocalBackend } from '../local/LocalBackend';
import { ownRewards } from '../local/otherStores';
import { deviceStorage } from '../local/ports';
import type { Backend } from '../types';
import { SupabaseAuth } from './auth';
import { connect } from './client';
import { createDraft } from './draft';
import { heldInvitation } from './invitation';
import { SupabaseBackend } from './SupabaseBackend';

export function createServerBackend(server: ServerConfig): Backend {
  return new SupabaseBackend({
    client: connect(server),
    auth: (needs) => new SupabaseAuth(needs),
    sync,
    lists: storeLists,
    community: officialIndex,
    // For whoever has no account: the app by itself, with nobody invented in it.
    guest: new LocalBackend({ company: false, community: officialIndex }),
    draft: createDraft(deviceStorage),
    rewards: ownRewards,
    invitation: () => heldInvitation(),
    onFront: (listener) => {
      AppState.addEventListener('change', (state) => {
        if (state === 'active') listener();
      });
    },
  });
}
