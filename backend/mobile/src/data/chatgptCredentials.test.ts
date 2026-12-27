import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHATGPT_CREDENTIAL_STORAGE_KEY, CHATGPT_PLAN_SCOPE, CHATGPT_RESOURCE_SCOPE,
  createChatGPTCredentialStore, type SecureKeyValueStore,
} from './chatgptCredentials.ts';

const valid = {
  clientId: 'oaiapp-example',
  hostId: 'urn:uuid:00000000-0000-4000-8000-000000000001',
  subject: 'subject-id',
  email: 'member@example.test',
  displayName: 'VAZHI tester',
  idToken: 'id-token-test',
  accessToken: 'access-token-test',
  refreshToken: 'refresh-token-test',
  expiresAt: 1_900_000_000,
  scopes: ['openid', 'profile', 'email', 'offline_access', CHATGPT_RESOURCE_SCOPE, CHATGPT_PLAN_SCOPE],
};

function memoryStore(): SecureKeyValueStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    async getItemAsync(key) { return values.get(key) ?? null; },
    async setItemAsync(key, value) { values.set(key, value); },
    async deleteItemAsync(key) { values.delete(key); },
  };
}

test('stores only a scoped credential and supports read/clear through injected secure storage', async () => {
  const storage = memoryStore();
  const store = createChatGPTCredentialStore(storage);
  await store.save(valid);
  assert.deepEqual(await store.read(), valid);
  assert.equal(storage.values.has(CHATGPT_CREDENTIAL_STORAGE_KEY), true);
  await store.clear();
  assert.equal(await store.read(), null);
});

test('stores identity credentials without treating them as plan-use authorization', async () => {
  const storage = memoryStore();
  const store = createChatGPTCredentialStore(storage);
  const identityOnly = { ...valid, scopes: ['openid', 'profile'] };
  await store.save(identityOnly);
  assert.deepEqual(await store.read(), identityOnly);
});

test('clears malformed or underscoped stored credentials without exposing them', async () => {
  const storage = memoryStore();
  storage.values.set(CHATGPT_CREDENTIAL_STORAGE_KEY, JSON.stringify({ ...valid, accessToken: '' }));
  const store = createChatGPTCredentialStore(storage);
  assert.equal(await store.read(), null);
  assert.equal(storage.values.size, 0);
});
