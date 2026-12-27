import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHATGPT_PLAN_SCOPE,
  CHATGPT_RESOURCE_SCOPE,
  createChatGPTCredentialStore,
  type SecureKeyValueStore,
} from './chatgptCredentials.ts';
import { ChatGPTTokenError, createChatGPTTokenProvider } from './chatgptToken.ts';

const valid = {
  clientId: 'oaiapp-test',
  hostId: 'urn:uuid:00000000-0000-4000-8000-000000000001',
  subject: 'subject-test',
  email: null,
  displayName: null,
  idToken: 'id-token-test',
  accessToken: 'access-token-old',
  refreshToken: 'refresh-token-old',
  expiresAt: 1_000_000,
  scopes: ['openid', 'offline_access', CHATGPT_RESOURCE_SCOPE, CHATGPT_PLAN_SCOPE],
};

function setup(initial: typeof valid | null = valid) {
  let stored = initial ? JSON.stringify(initial) : null;
  const storage: SecureKeyValueStore = {
    async getItemAsync() { return stored; },
    async setItemAsync(_key, value) { stored = value; },
    async deleteItemAsync() { stored = null; },
  };
  const store = createChatGPTCredentialStore(storage);
  return { store, readRaw: () => stored };
}

test('returns a non-expiring access token without network access', async () => {
  const { store } = setup({ ...valid, expiresAt: 5_000_000 });
  const provider = createChatGPTTokenProvider(store, async () => {
    throw new Error('unexpected network');
  }, () => 1_000_000);
  assert.equal(await provider.getAccessToken(), 'access-token-old');
});

test('refreshes directly with the registered client and atomically saves replacement tokens', async () => {
  const { store } = setup();
  let request: RequestInit | undefined;
  const provider = createChatGPTTokenProvider(store, async (_url, init) => {
    request = init;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          access_token: 'access-token-new',
          refresh_token: 'refresh-token-new',
          expires_in: 3600,
          scope: `openid offline_access ${CHATGPT_RESOURCE_SCOPE} ${CHATGPT_PLAN_SCOPE}`,
        };
      },
    };
  }, () => 1_000_000);

  assert.equal(await provider.getAccessToken(), 'access-token-new');
  assert.equal(request?.method, 'POST');
  assert.equal((request?.headers as Record<string, string>)['Content-Type'], 'application/x-www-form-urlencoded');
  assert.equal(String(request?.body).includes('refresh-token-old'), true);
  assert.equal(String(request?.body).includes('oaiapp-test'), true);
  assert.deepEqual(await store.read(), {
    ...valid,
    accessToken: 'access-token-new',
    refreshToken: 'refresh-token-new',
    expiresAt: 4_600_000,
  });
});

test('refuses to refresh when plan usage scope is missing', async () => {
  const { store } = setup({ ...valid, scopes: ['openid', 'offline_access'] });
  const provider = createChatGPTTokenProvider(store, async () => {
    throw new Error('unexpected network');
  }, () => 1_000_000);
  await assert.rejects(provider.getAccessToken(), (error: unknown) =>
    error instanceof ChatGPTTokenError && error.code === 'CHATGPT_PLAN_USAGE_NOT_AUTHORIZED');
});

test('clears a terminally invalid refresh token but retains credentials on temporary failures', async () => {
  const invalid = setup();
  const badProvider = createChatGPTTokenProvider(invalid.store, async () => ({
    ok: false,
    status: 400,
    async json() { return { error: 'invalid_grant' }; },
  }), () => 1_000_000);
  await assert.rejects(badProvider.getAccessToken(), (error: unknown) =>
    error instanceof ChatGPTTokenError && error.code === 'CHATGPT_RECONNECT_REQUIRED');
  assert.equal(await invalid.store.read(), null);

  const temporary = setup();
  const temporaryProvider = createChatGPTTokenProvider(temporary.store, async () => ({
    ok: false,
    status: 503,
    async json() { return { detail: 'unavailable' }; },
  }), () => 1_000_000);
  await assert.rejects(temporaryProvider.getAccessToken(), (error: unknown) =>
    error instanceof ChatGPTTokenError && error.code === 'CHATGPT_AUTH_UNAVAILABLE');
  assert.notEqual(await temporary.store.read(), null);
});
