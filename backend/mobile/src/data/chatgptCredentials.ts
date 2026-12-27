export const CHATGPT_PLAN_SCOPE = 'chatgpt.tokens.use.direct';
export const CHATGPT_RESOURCE_SCOPE = 'resource.invoke';
const STORAGE_KEY = 'vazhi.chatgpt-plan-credential.v1';

export interface ChatGPTCredential {
  clientId: string;
  hostId: string;
  subject: string;
  email: string | null;
  displayName: string | null;
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scopes: string[];
}

export interface SecureKeyValueStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 65_536;
}

export function validateChatGPTCredential(value: unknown): value is ChatGPTCredential {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const credential = value as Partial<ChatGPTCredential>;
  return nonEmpty(credential.clientId)
    && nonEmpty(credential.hostId)
    && nonEmpty(credential.subject)
    && (credential.email === null || nonEmpty(credential.email))
    && (credential.displayName === null || nonEmpty(credential.displayName))
    && nonEmpty(credential.idToken)
    && nonEmpty(credential.accessToken)
    && nonEmpty(credential.refreshToken)
    && typeof credential.expiresAt === 'number'
    && Number.isSafeInteger(credential.expiresAt)
    && credential.expiresAt > 0
    && Array.isArray(credential.scopes)
    && credential.scopes.every(nonEmpty);
}

export function createChatGPTCredentialStore(storage: SecureKeyValueStore) {
  return {
    async save(credential: ChatGPTCredential): Promise<void> {
      if (!validateChatGPTCredential(credential)) throw new Error('INVALID_CHATGPT_CREDENTIAL');
      await storage.setItemAsync(STORAGE_KEY, JSON.stringify(credential));
    },
    async read(): Promise<ChatGPTCredential | null> {
      const raw = await storage.getItemAsync(STORAGE_KEY);
      if (!raw) return null;
      try {
        const value: unknown = JSON.parse(raw);
        if (validateChatGPTCredential(value)) return value;
      } catch {
        // Treat damaged secure data as disconnected. Never log credentials.
      }
      await storage.deleteItemAsync(STORAGE_KEY);
      return null;
    },
    async clear(): Promise<void> {
      await storage.deleteItemAsync(STORAGE_KEY);
    },
  };
}

export type ChatGPTCredentialStore = ReturnType<typeof createChatGPTCredentialStore>;

export { STORAGE_KEY as CHATGPT_CREDENTIAL_STORAGE_KEY };
