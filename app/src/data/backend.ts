import 'react-native-url-polyfill/auto';
import { createClient, type User } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { fetch as expoFetch } from 'expo/fetch';
import { getNetworkStateAsync } from 'expo-network';
import Storage from 'expo-sqlite/kv-store';
import { createFamilyClient, FamilyError } from './family';
import { InterpretationError } from './interpretation';

export interface DemoIdentity {
  accountId: string;
  contributor: string;
}

const accountKey = 'vazhi:local-account';
const sessionKey = 'vazhi:supabase-session';

export async function readLocalIdentity(): Promise<DemoIdentity | null> {
  const value = await Storage.getItem(accountKey);
  if (!value) return null;
  try {
    const identity = JSON.parse(value) as Partial<DemoIdentity> | null;
    if (typeof identity?.accountId === 'string' && typeof identity.contributor === 'string') {
      return { accountId: identity.accountId, contributor: identity.contributor };
    }
  } catch {
    // A missing or damaged local account does not authorize opening a routine.
  }
  return null;
}

export async function clearLocalIdentity(): Promise<void> {
  await Storage.removeItem(accountKey);
}

function isPermanent(user: User | undefined): user is User {
  return Boolean(user && user.role === 'authenticated' && user.is_anonymous === false
    && String(user.app_metadata?.role ?? '').toLowerCase() !== 'guest'
    && String(user.app_metadata?.is_guest ?? '').toLowerCase() !== 'true');
}

async function isOffline(): Promise<boolean> {
  const network = await getNetworkStateAsync();
  return network.isConnected === false || network.isInternetReachable === false;
}

export function createDemoBackend() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !url.startsWith('https://') || !publishableKey?.startsWith('sb_publishable_')) return null;
  const client = createClient(url, publishableKey, {
    auth: {
      storage: Storage,
      storageKey: sessionKey,
      persistSession: true,
      // Offline replay reads the stored identity before any access-token refresh.
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  let authRevision = 0;
  let pendingAuthChanges = 0;
  const family = createFamilyClient({
    url,
    publishableKey,
    fetch: expoFetch,
    requestId: randomUUID,
    async authorize(accountId) {
      const revision = authRevision;
      async function assertCurrent() {
        const identity = await readLocalIdentity();
        if (revision !== authRevision || pendingAuthChanges || identity?.accountId !== accountId) {
          throw new FamilyError('AUTH_REQUIRED');
        }
      }
      await assertCurrent();
      if (await isOffline()) throw new FamilyError('OFFLINE');
      await assertCurrent();
      const { data, error } = await client.auth.getSession();
      if (error) {
        throw new FamilyError(error.status && error.status >= 400 && error.status < 500
          ? 'AUTH_REQUIRED' : 'UNAVAILABLE');
      }
      const session = data.session;
      if (!session?.access_token || session.user?.id !== accountId) throw new FamilyError('AUTH_REQUIRED');
      if (!isPermanent(session.user)) throw new FamilyError('ACCESS_DENIED');
      await assertCurrent();
      return { accessToken: session.access_token, assertCurrent };
    },
  });

  return {
    familyList: family.list,
    familyPublish: family.publish,
    familyDownload: family.download,

    async signIn(email: string, password: string): Promise<DemoIdentity> {
      authRevision += 1;
      pendingAuthChanges += 1;
      try {
        if (await isOffline()) throw new InterpretationError('OFFLINE');
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new InterpretationError('AUTH_REQUIRED');
        if (!isPermanent(data.user)) {
          await client.auth.signOut({ scope: 'local' });
          throw new InterpretationError('ACCESS_DENIED');
        }
        const displayName: unknown = data.user.user_metadata.display_name;
        const identity = {
          accountId: data.user.id,
          contributor: typeof displayName === 'string' && displayName.trim() ? displayName.trim() : 'Family member',
        };
        await Storage.setItem(accountKey, JSON.stringify(identity));
        return identity;
      } finally {
        pendingAuthChanges -= 1;
      }
    },

    async signOut(): Promise<void> {
      authRevision += 1;
      pendingAuthChanges += 1;
      try {
        await clearLocalIdentity();
        try {
          if ((await getNetworkStateAsync()).isConnected) await client.auth.signOut({ scope: 'local' });
        } finally {
          await Storage.removeItem(sessionKey);
        }
      } finally {
        pendingAuthChanges -= 1;
      }
    },

  };
}
