import {
  InterpretationError,
  parseInterpretation,
  type InterpretationInput,
} from '../interpretation.ts';
import type { Interpretation } from '../../contracts/interpretation.ts';

const MODELS_URL = 'https://api.openai.com/v1/models';
const RESPONSES_URL = 'https://api.openai.com/v1/responses';
const DEFAULT_TIMEOUT_MS = 30_000;

export interface ChatGptPlanModel {
  slug: string;
  displayName: string;
}

export interface ChatGptPlanInterpretationRequest {
  input: InterpretationInput;
  model: ChatGptPlanModel;
  imageDataUrl: string;
  accessToken: string;
}

export type ChatGptPlanFetch = typeof fetch;

export interface ChatGptPlanClientOptions {
  fetch?: ChatGptPlanFetch;
  timeoutMs?: number;
}

interface SseEvent {
  name: string;
  data: string;
}

const interpretationSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['status', 'goal', 'modelLabel', 'visibleLabels', 'missingEvidence'],
  properties: {
    status: {
      type: 'string',
      enum: ['candidate', 'retake', 'unsupported'],
    },
    goal: {
      anyOf: [
        { type: 'string', enum: ['quick_wash'] },
        { type: 'null' },
      ],
    },
    modelLabel: {
      anyOf: [
        { type: 'string' },
        { type: 'null' },
      ],
    },
    visibleLabels: {
      type: 'array',
      items: { type: 'string' },
    },
    missingEvidence: {
      type: 'array',
      items: { type: 'string' },
    },
  },
} as const;

const interpretationInstructions = [
  'Inspect the household appliance control-panel image and the user request.',
  'This prototype supports identifying the W1 washer Quick Wash program only.',
  'Use candidate only when the image clearly shows the W1 model and Quick Wash program; then set goal to quick_wash, modelLabel to W1, and missingEvidence to an empty array.',
  'Use retake when relevant evidence is missing or unreadable and list the missing evidence.',
  'Use unsupported when the request is not the supported W1 Quick Wash task.',
  'Do not infer labels or settings that are not visible.',
  'Return only the JSON object required by the supplied schema.',
].join(' ');

export function createChatGptPlanClient(options: ChatGptPlanClientOptions = {}) {
  const fetcher = options.fetch ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('timeoutMs must be a positive finite number');
  }

  return {
    async listModels(accessToken: string): Promise<ChatGptPlanModel[]> {
      const token = requireToken(accessToken);
      return withTimeout(timeoutMs, async (signal) => {
        const response = await fetcher(MODELS_URL, {
          method: 'GET',
          headers: authorizationHeaders(token),
          redirect: 'error',
          signal,
        });
        const body = await readJson(response);
        if (!response.ok) throw httpError(response.status, body);
        return parseModels(body);
      });
    },

    async interpret(request: ChatGptPlanInterpretationRequest): Promise<Interpretation> {
      const token = requireToken(request.accessToken);
      const imageDataUrl = requireJpegDataUrl(request.imageDataUrl);
      const input = request.input;
      if (!input || typeof input.text !== 'string') {
        throw new InterpretationError('INVALID_AI_INPUT');
      }
      const transcript = input.text.trim();
      const model = requireModel(request.model);
      const body = {
        model: model.slug,
        instructions: `${interpretationInstructions} Requested locale: ${input.locale}.`,
        input: [
          {
            role: 'user',
            content: [
              { type: 'input_text', text: transcript },
              { type: 'input_image', image_url: imageDataUrl },
            ],
          },
        ],
        text: {
          format: {
            type: 'json_schema',
            name: 'vazhi_panel_interpretation',
            strict: true,
            schema: interpretationSchema,
          },
        },
        store: false,
        stream: true,
      };

      return withTimeout(timeoutMs, async (signal) => {
        const response = await fetcher(RESPONSES_URL, {
          method: 'POST',
          headers: {
            ...authorizationHeaders(token),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          redirect: 'error',
          signal,
        });
        if (!response.ok) {
          throw httpError(response.status, await readJson(response));
        }

        const output = await readResponseText(response);
        let modelOutput: unknown;
        try {
          modelOutput = JSON.parse(output) as unknown;
        } catch {
          throw new InterpretationError('INVALID_AI_OUTPUT');
        }

        const fields = isRecord(modelOutput) ? modelOutput : {};
        return parseInterpretation({
          status: fields.status,
          goal: fields.goal,
          modelLabel: fields.modelLabel,
          visibleLabels: fields.visibleLabels,
          missingEvidence: fields.missingEvidence,
          requestId: input.requestId,
          frameId: input.frameId,
          transcript,
        }, input);
      });
    },
  };
}

function authorizationHeaders(accessToken: string): Record<string, string> {
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json, text/event-stream',
  };
}

function requireToken(accessToken: string): string {
  if (typeof accessToken !== 'string' || !accessToken.trim()) {
    throw new InterpretationError('AUTH_REQUIRED');
  }
  return accessToken.trim();
}

function requireModel(model: ChatGptPlanModel): ChatGptPlanModel {
  if (!model || typeof model.slug !== 'string' || !model.slug.trim()
    || typeof model.displayName !== 'string' || !model.displayName.trim()) {
    throw new InterpretationError('MODEL_REQUIRED');
  }
  return { slug: model.slug.trim(), displayName: model.displayName.trim() };
}

function requireJpegDataUrl(imageDataUrl: string): string {
  if (typeof imageDataUrl !== 'string') {
    throw new InterpretationError('INVALID_IMAGE');
  }
  const prefix = 'data:image/jpeg;base64,';
  if (!imageDataUrl.startsWith(prefix)) {
    throw new InterpretationError('INVALID_IMAGE');
  }
  const payload = imageDataUrl.slice(prefix.length);
  const isBase64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}(?:==)?|[A-Za-z0-9+/]{3}=?)?$/.test(payload);
  if (!payload || payload.length > 1_398_104 || !isBase64) {
    throw new InterpretationError('INVALID_IMAGE');
  }
  return imageDataUrl;
}

async function withTimeout<T>(
  timeoutMs: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new InterpretationError('TIMEOUT'));
    }, timeoutMs);
  });
  try {
    return await Promise.race([operation(controller.signal), timeout]);
  } catch (error) {
    if (error instanceof InterpretationError) throw error;
    if (controller.signal.aborted) throw new InterpretationError('TIMEOUT');
    throw new InterpretationError('UNAVAILABLE');
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json() as unknown;
  } catch {
    return null;
  }
}

function parseModels(body: unknown): ChatGptPlanModel[] {
  if (!isRecord(body) || !Array.isArray(body.models)) {
    throw new InterpretationError('INVALID_MODEL_RESPONSE');
  }
  return body.models.flatMap((entry) => {
    if (!isRecord(entry) || entry.visibility !== 'list'
      || typeof entry.slug !== 'string' || !entry.slug.trim()
      || typeof entry.display_name !== 'string' || !entry.display_name.trim()) {
      return [];
    }
    return [{ slug: entry.slug.trim(), displayName: entry.display_name.trim() }];
  });
}

function httpError(status: number, body: unknown): InterpretationError {
  const code = errorCode(body);
  if (isUsageLimitCode(code) || status === 402) {
    return new InterpretationError('USAGE_LIMIT');
  }
  const specific = sharedErrorCode(code);
  if (specific) return new InterpretationError(specific);
  if (status === 401) return new InterpretationError('AUTH_REQUIRED');
  if (status === 429) return new InterpretationError('RATE_LIMITED');
  if (status === 403) return new InterpretationError('PLAN_ACCESS_DENIED');
  return new InterpretationError('UNAVAILABLE');
}

function errorCode(body: unknown): string | null {
  if (!isRecord(body)) return null;
  const nested = isRecord(body.error) ? body.error : null;
  for (const value of [body.code, nested?.code, body.type, nested?.type]) {
    if (typeof value === 'string') return value.toLowerCase();
  }
  return null;
}

function isUsageLimitCode(code: string | null): boolean {
  return code !== null && [
    'usage_limit',
    'usage_limit_reached',
    'plan_limit_reached',
    'subscription_limit_reached',
    'insufficient_quota',
    'billing_hard_limit_reached',
    'subscription_sharing_usage_limit_exceeded',
  ].includes(code);
}

function sharedErrorCode(code: string | null): string | null {
  if (code === 'subscription_sharing_usage_unavailable') return 'USAGE_UNAVAILABLE';
  if (code === 'subscription_sharing_user_not_eligible') return 'PLAN_INELIGIBLE';
  if (code === 'subscription_sharing_invalid_user') return 'AUTH_REQUIRED';
  if (code === 'subscription_sharing_unsupported_capability') return 'UNSUPPORTED_CAPABILITY';
  if (code === 'subscription_sharing_route_not_supported') return 'UNSUPPORTED_ROUTE';
  if (code === 'chatpass_v2_scope_not_authorized'
    || code === 'chatpass_v2_invalid_authorization_context' || isScopeCode(code)) {
    return 'SCOPE_REQUIRED';
  }
  return null;
}

function isScopeCode(code: string | null): boolean {
  return code !== null && [
    'insufficient_scope',
    'missing_scope',
    'scope_required',
    'oauth_scope_missing',
  ].includes(code);
}

async function readResponseText(response: Response): Promise<string> {
  if (!response.body) throw new InterpretationError('AI_STREAM_ERROR');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let output = '';
  let completedText = '';

  const processEvent = ({ name, data }: SseEvent): boolean => {
    if (!data || data === '[DONE]') return false;
    let event: unknown;
    try {
      event = JSON.parse(data) as unknown;
    } catch {
      throw new InterpretationError('AI_STREAM_ERROR');
    }
    if (!isRecord(event)) throw new InterpretationError('AI_STREAM_ERROR');

    const type = typeof event.type === 'string' ? event.type : name;
    if (type === 'response.output_text.delta') {
      if (typeof event.delta !== 'string') throw new InterpretationError('AI_STREAM_ERROR');
      output += event.delta;
      return false;
    }
    if (type === 'response.output_text.done') {
      if (typeof event.text === 'string') completedText = event.text;
      return false;
    }
    if (type === 'response.failed' || type === 'response.incomplete' || type === 'error') {
      const code = eventCode(event);
      if (isUsageLimitCode(code)) throw new InterpretationError('USAGE_LIMIT');
      const specific = sharedErrorCode(code);
      if (specific) throw new InterpretationError(specific);
      throw new InterpretationError(type === 'response.incomplete'
        ? 'AI_RESPONSE_INCOMPLETE'
        : 'AI_RESPONSE_FAILED');
    }
    if (type === 'response.completed') {
      if (!output) output = completedText || extractResponseText(event.response);
      return true;
    }
    if (name === 'error') throw new InterpretationError('AI_STREAM_ERROR');
    return false;
  };

  const processBuffer = (flush: boolean): boolean => {
    for (;;) {
      const separator = /\r\n\r\n|\n\n|\r\r/.exec(buffer);
      if (!separator || separator.index === undefined) break;
      const rawEvent = buffer.slice(0, separator.index);
      buffer = buffer.slice(separator.index + separator[0].length);
      if (processEvent(parseSseEvent(rawEvent))) return true;
    }
    if (flush && buffer) {
      const rawEvent = buffer;
      buffer = '';
      return processEvent(parseSseEvent(rawEvent));
    }
    return false;
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        if (processBuffer(true)) return output;
        throw new InterpretationError('AI_STREAM_INCOMPLETE');
      }
      buffer += decoder.decode(value, { stream: true });
      if (processBuffer(false)) return output;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

function parseSseEvent(rawEvent: string): SseEvent {
  let name = '';
  const data: string[] = [];
  for (const line of rawEvent.split(/\r\n|\n|\r/)) {
    if (!line || line.startsWith(':')) continue;
    const colon = line.indexOf(':');
    const field = colon < 0 ? line : line.slice(0, colon);
    let value = colon < 0 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'event') name = value;
    else if (field === 'data') data.push(value);
  }
  return { name, data: data.join('\n') };
}

function eventCode(event: Record<string, unknown>): string | null {
  const nestedResponse = isRecord(event.response) ? event.response : null;
  const directError = errorCode({ error: event.error, code: event.code });
  if (directError) return directError;
  return nestedResponse
    ? errorCode({
      error: nestedResponse.error,
      code: nestedResponse.code,
      type: nestedResponse.type,
    })
    : null;
}

function extractResponseText(response: unknown): string {
  if (!isRecord(response) || !Array.isArray(response.output)) return '';
  let text = '';
  for (const item of response.output) {
    if (!isRecord(item) || !Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (isRecord(part) && part.type === 'output_text' && typeof part.text === 'string') {
        text += part.text;
      }
    }
  }
  return text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
