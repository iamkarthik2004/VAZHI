import { requireOptionalNativeModule } from 'expo';
import { AuthRequest } from 'expo-auth-session';
import { randomUUID } from 'expo-crypto';
import { fetch } from 'expo/fetch';
import { openBrowserAsync } from 'expo-web-browser';
import { CHATGPT_PLAN_SCOPE, CHATGPT_RESOURCE_SCOPE } from './chatgptCredentials';
import { chatGPTCredentialStore, getChatGPTAgentHostId } from './chatgptSecureStore';
import { InterpretationError } from './interpretation';

interface LoopbackModule {
  startCallback(): Promise<number>;
  readCallback(state: string): Promise<string>;
  closeCallback(): Promise<void>;
  verifyIdentitySignature(token: string, jwks: string): Promise<string>;
}

const issuer = 'https://auth.openai.com';
const resource = 'https://api.openai.com/v1';
const scopes = ['openid', 'profile', 'email', 'offline_access', CHATGPT_RESOURCE_SCOPE, CHATGPT_PLAN_SCOPE];
const loopback = requireOptionalNativeModule<LoopbackModule>('VazhiChatGPT');
export const chatGPTSignInAvailable = loopback !== null;

function requireEndpoint(value: unknown): string {
  if (typeof value !== 'string' || new URL(value).origin !== issuer) {
    throw new InterpretationError('CHATGPT_CONFIGURATION');
  }
  return value;
}

async function openAI(url: string, parameters?: Record<string, string>) {
  return fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
    ...(parameters ? { method: 'POST', body: new URLSearchParams(parameters).toString(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' } } : {}),
  });
}

async function discovery() {
  const response = await openAI(`${issuer}/.well-known/openid-configuration`);
  if (!response.ok) throw new InterpretationError('CHATGPT_AUTH_UNAVAILABLE');
  const config = await response.json();
  if (config?.issuer !== issuer) throw new InterpretationError('CHATGPT_CONFIGURATION');
  return {
    authorizationEndpoint: requireEndpoint(config.authorization_endpoint),
    tokenEndpoint: requireEndpoint(config.token_endpoint),
    jwksUri: requireEndpoint(config.jwks_uri),
    revocationEndpoint: requireEndpoint(config.revocation_endpoint),
  };
}

export async function connectChatGPT(): Promise<void> {
  const native = loopback;
  if (!native) throw new InterpretationError('CHATGPT_NATIVE_BUILD_REQUIRED');
  const config = await discovery();
  const hostId = await getChatGPTAgentHostId();
  const previous = await chatGPTCredentialStore.read();
  const pendingClient = previous?.clientId ?? 'dynamic_agent_client';
  const state = randomUUID();
  const nonce = randomUUID();
  const port = await native.startCallback();
  const redirectUri = `http://127.0.0.1:${port}/auth/callback`;
  let code: string;
  let clientId: string;
  const request = new AuthRequest({
    clientId: pendingClient, redirectUri, scopes, state,
    extraParams: {
      resource, nonce, ext_agent_host_id: hostId,
      ...(previous ? { id_token_hint: previous.idToken } : { agent_name_hint: 'VAZHI' }),
    },
  });
  try {
    const browserUrl = await request.makeAuthUrlAsync(config);
    await openBrowserAsync(browserUrl);
    const callback = new URLSearchParams(await native.readCallback(state));
    if (callback.get('state') !== state || (callback.has('iss') && callback.get('iss') !== issuer)) {
      throw new InterpretationError('CHATGPT_INVALID_CALLBACK');
    }
    if (callback.get('error') === 'access_denied') throw new InterpretationError('CHATGPT_CONSENT_DECLINED');
    code = callback.get('code') ?? '';
    clientId = callback.get('client_id') ?? previous?.clientId ?? '';
    if (callback.has('error') || !code || !/^oaiapp_[A-Za-z0-9_-]+$/.test(clientId)
      || (previous && previous.clientId !== clientId)) {
      throw new InterpretationError('CHATGPT_INVALID_CALLBACK');
    }
  } finally {
    await native.closeCallback();
  }

  const verifier = request.codeVerifier;
  if (!verifier) throw new InterpretationError('CHATGPT_CONFIGURATION');
  const response = await openAI(config.tokenEndpoint, {
    grant_type: 'authorization_code', code, client_id: clientId, redirect_uri: redirectUri,
    code_verifier: verifier, resource,
  });
  if (!response.ok) throw new InterpretationError('CHATGPT_CODE_EXCHANGE_FAILED');
  const token = await response.json();
  const granted = typeof token?.scope === 'string' ? token.scope.split(/\s+/).filter(Boolean) : [];
  if (typeof token?.access_token !== 'string' || typeof token.refresh_token !== 'string'
    || typeof token.id_token !== 'string' || token.token_type?.toLowerCase() !== 'bearer'
    || !Number.isSafeInteger(token.expires_in) || token.expires_in <= 0) {
    throw new InterpretationError('CHATGPT_INVALID_TOKEN_RESPONSE');
  }
  try {
    const keys = await openAI(config.jwksUri);
    if (!keys.ok) throw new InterpretationError('CHATGPT_AUTH_UNAVAILABLE');
    const claims = JSON.parse(await native.verifyIdentitySignature(token.id_token, await keys.text()));
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    const now = Date.now();
    if (claims.iss !== issuer || !audiences.includes(clientId) || claims.nonce !== nonce
      || typeof claims.sub !== 'string' || !claims.sub || (previous && previous.subject !== claims.sub)
      || !Number.isFinite(claims.exp) || claims.exp <= now / 1000
      || !Number.isFinite(claims.iat) || claims.iat > now / 1000 + 5
      || ((audiences.length > 1 || claims.azp !== undefined) && claims.azp !== clientId)) {
      throw new InterpretationError('CHATGPT_INVALID_ID_TOKEN');
    }
    if (!granted.includes(CHATGPT_PLAN_SCOPE) || !granted.includes(CHATGPT_RESOURCE_SCOPE)) {
      throw new InterpretationError('CHATGPT_PLAN_USAGE_NOT_AUTHORIZED');
    }
    await chatGPTCredentialStore.save({
      clientId, hostId, subject: claims.sub,
      email: claims.email_verified === true && typeof claims.email === 'string' ? claims.email : null,
      displayName: typeof claims.name === 'string' ? claims.name : null,
      accessToken: token.access_token, refreshToken: token.refresh_token, idToken: token.id_token,
      expiresAt: now + token.expires_in * 1000, scopes: granted,
    });
  } catch (error) {
    await revoke(config.revocationEndpoint, clientId, token.refresh_token).catch(() => {});
    throw error;
  }
}

async function revoke(endpoint: string, clientId: string, refreshToken: string) {
  const response = await openAI(endpoint, {
    token: refreshToken, token_type_hint: 'refresh_token', client_id: clientId,
  });
  if (!response.ok) throw new InterpretationError('CHATGPT_REVOCATION_UNCONFIRMED');
}

export async function disconnectChatGPT(): Promise<void> {
  const previous = await chatGPTCredentialStore.read();
  if (!previous) return;
  try {
    const config = await discovery();
    await revoke(config.revocationEndpoint, previous.clientId, previous.refreshToken);
  } catch {
    throw new InterpretationError('CHATGPT_REVOCATION_UNCONFIRMED');
  } finally {
    await chatGPTCredentialStore.clear();
  }
}
