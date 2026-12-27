import {
  CHATGPT_PLAN_SCOPE,
  CHATGPT_RESOURCE_SCOPE,
  type ChatGPTCredential,
  type ChatGPTCredentialStore,
} from './chatgptCredentials.ts';

const TOKEN_ENDPOINT = 'https://auth.openai.com/api/accounts/oauth/token';
const RESOURCE = 'https://api.openai.com/v1';
const REFRESH_MARGIN_MS = 60_000;

export class ChatGPTTokenError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

type FetchResponse = Pick<Response, 'ok' | 'status' | 'json'>;
export type TokenFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<FetchResponse>;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 65_536;
}

function scopes(value: unknown, fallback: string[]): string[] | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'string') return null;
  return value.trim().split(/\s+/).filter(Boolean);
}

function hasPlanScope(credential: ChatGPTCredential): boolean {
  return credential.scopes.includes(CHATGPT_PLAN_SCOPE)
    && credential.scopes.includes(CHATGPT_RESOURCE_SCOPE);
}

function refreshErrorCode(body: unknown): string | null {
  const root = record(body);
  const error = record(root?.error);
  return typeof error?.code === 'string'
    ? error.code
    : typeof root?.error === 'string' ? root.error : null;
}

export function createChatGPTTokenProvider(
  store: ChatGPTCredentialStore,
  fetcher: TokenFetch = fetch,
  now: () => number = Date.now,
) {
  let refreshInFlight: Promise<string> | null = null;

  async function refresh(credential: ChatGPTCredential): Promise<string> {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: credential.clientId,
      refresh_token: credential.refreshToken,
      resource: RESOURCE,
    });

    let response: FetchResponse;
    try {
      response = await fetcher(TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new ChatGPTTokenError('CHATGPT_AUTH_UNAVAILABLE');
    }

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      // A malformed response is handled below without logging its body.
    }

    if (!response.ok) {
      const code = refreshErrorCode(payload);
      if (code === 'invalid_grant' || code === 'invalid_refresh_token'
        || code === 'refresh_token_expired' || code === 'refresh_token_invalidated'
        || code === 'refresh_token_reused' || code === 'token_expired') {
        await store.clear();
        throw new ChatGPTTokenError('CHATGPT_RECONNECT_REQUIRED');
      }
      if (code === 'invalid_client') throw new ChatGPTTokenError('CHATGPT_CONFIGURATION');
      throw new ChatGPTTokenError('CHATGPT_AUTH_UNAVAILABLE');
    }

    const token = record(payload);
    const expiresIn = token?.expires_in;
    const grantedScopes = scopes(token?.scope, credential.scopes);
    if (!token || !isNonEmpty(token.access_token) || !isNonEmpty(token.refresh_token)
      || typeof expiresIn !== 'number' || !Number.isFinite(expiresIn)
      || expiresIn <= 0 || expiresIn > 31 * 24 * 60 * 60
      || !grantedScopes?.includes(CHATGPT_PLAN_SCOPE)
      || !grantedScopes.includes(CHATGPT_RESOURCE_SCOPE)) {
      throw new ChatGPTTokenError('CHATGPT_INVALID_TOKEN_RESPONSE');
    }

    const next: ChatGPTCredential = {
      ...credential,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: now() + Math.floor(expiresIn * 1000),
      scopes: grantedScopes,
    };
    await store.save(next);
    return next.accessToken;
  }

  return {
    async getAccessToken(): Promise<string> {
      const credential = await store.read();
      if (!credential) throw new ChatGPTTokenError('CHATGPT_NOT_CONNECTED');
      if (!hasPlanScope(credential)) {
        throw new ChatGPTTokenError('CHATGPT_PLAN_USAGE_NOT_AUTHORIZED');
      }
      if (credential.expiresAt > now() + REFRESH_MARGIN_MS) return credential.accessToken;

      if (!refreshInFlight) {
        refreshInFlight = refresh(credential).finally(() => {
          refreshInFlight = null;
        });
      }
      return refreshInFlight;
    },
  };
}
