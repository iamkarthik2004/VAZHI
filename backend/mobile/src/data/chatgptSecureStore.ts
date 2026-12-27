import { randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { createChatGPTCredentialStore } from './chatgptCredentials.ts';

const HOST_ID_KEY = 'vazhi.chatgpt-agent-host-id.v1';

export const chatGPTCredentialStore = createChatGPTCredentialStore({
  getItemAsync: SecureStore.getItemAsync,
  setItemAsync: SecureStore.setItemAsync,
  deleteItemAsync: SecureStore.deleteItemAsync,
});

export async function getChatGPTAgentHostId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(HOST_ID_KEY);
  if (existing && /^urn:uuid:[0-9a-f-]{36}$/i.test(existing)) return existing;
  const hostId = `urn:uuid:${randomUUID()}`;
  await SecureStore.setItemAsync(HOST_ID_KEY, hostId);
  return hostId;
}
