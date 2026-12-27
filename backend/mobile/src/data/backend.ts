import 'react-native-url-polyfill/auto';
import { createClient, type User } from '@supabase/supabase-js';
import { getNetworkStateAsync } from 'expo-network';
import Storage from 'expo-sqlite/kv-store';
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
    && user.app_metadata.role !== 'guest' && user.app_metadata.is_guest !== true);
}

async function requireNetwork() {
  const network = await getNetworkStateAsync();
  if (network.isConnected === false || network.isInternetReachable === false) {
    throw new InterpretationError('OFFLINE');
  }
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
  return {
    async signIn(email: string, password: string): Promise<DemoIdentity> {
      await requireNetwork();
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
    },

    async signOut(): Promise<void> {
      await clearLocalIdentity();
      try {
        if ((await getNetworkStateAsync()).isConnected) await client.auth.signOut({ scope: 'local' });
      } finally {
        await Storage.removeItem(sessionKey);
      }
    },

  };
}
