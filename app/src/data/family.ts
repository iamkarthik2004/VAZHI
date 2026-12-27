import { W1_GUIDE, type Guide, type Locale, type ReadingEvidence } from '../contracts/guidance.ts';
import type { LocalRoutine } from './routines.ts';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const requestIdPattern = /^[A-Za-z0-9_-]{1,128}$/;

const httpErrors = {
  400: 'INVALID_INPUT',
  401: 'AUTH_REQUIRED',
  403: 'ACCESS_DENIED',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'TOO_LARGE',
} as const;

export class FamilyError extends Error {
  readonly code: typeof httpErrors[keyof typeof httpErrors] | 'OFFLINE' | 'TIMEOUT' | 'UNAVAILABLE';

  constructor(code: FamilyError['code']) {
    super(code);
    this.code = code;
  }
}

export interface FamilyPublication {
  versionId: string;
  contributor: string;
  createdAt: string;
}

export interface FamilyRoutineSummary extends FamilyPublication {
  title: string;
  locale: Locale;
}

export interface FamilyDownload extends FamilyRoutineSummary {
  tip: string | null;
  guide: Guide;
}

interface FamilyClientOptions {
  url: string;
  publishableKey: string;
  authorize(accountId: string): Promise<{ accessToken: string; assertCurrent(): Promise<void> }>;
  requestId(): string;
  fetch: typeof fetch;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isFamilyId(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

function validText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.trim() === value
    && value.length > 0 && [...value].length <= maxLength;
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const time = new Date(value);
  return Number.isFinite(time.valueOf()) && time.toISOString() === value;
}

// The function checks exact JSON equality. Key order can change in Postgres JSONB.
function sameJson(value: unknown, reviewed: unknown): boolean {
  if (value === reviewed) return true;
  if (Array.isArray(reviewed)) {
    return Array.isArray(value) && value.length === reviewed.length
      && reviewed.every((entry, index) => sameJson(value[index], entry));
  }
  if (!isRecord(value) || !isRecord(reviewed)) return false;
  const keys = Object.keys(reviewed);
  return Object.keys(value).length === keys.length
    && keys.every((key) => Object.hasOwn(value, key) && sameJson(value[key], reviewed[key]));
}

function readPublication(value: unknown): FamilyPublication | null {
  if (!isRecord(value) || !isFamilyId(value.versionId) || !isFamilyId(value.contributor)
      || !isTimestamp(value.createdAt)) return null;
  return { versionId: value.versionId, contributor: value.contributor, createdAt: value.createdAt };
}

function readSummary(value: unknown): FamilyRoutineSummary | null {
  if (!isRecord(value) || !validText(value.title, 60) || (value.locale !== 'ml-IN' && value.locale !== 'en')) {
    return null;
  }
  const publication = readPublication(value);
  return publication ? { ...publication, title: value.title, locale: value.locale } : null;
}

export function readFamilyDownload(value: unknown): FamilyDownload | null {
  if (!isRecord(value) || (value.tip !== null && !validText(value.tip, 160))
      || !sameJson(value.guide, W1_GUIDE)) return null;
  const summary = readSummary(value);
  return summary ? { ...summary, tip: value.tip, guide: value.guide as Guide } : null;
}

function publishFields(accountId: string, routine: LocalRoutine) {
  if (routine.accountId !== accountId || routine.source === 'downloaded') {
    throw new FamilyError('ACCESS_DENIED');
  }
  const { operationId, title, tip, locale, guide, before, after } = routine;
  if (!isFamilyId(operationId) || routine.id !== operationId || !validText(title, 60)
      || (tip !== null && !validText(tip, 160)) || (locale !== 'ml-IN' && locale !== 'en')
      || !sameJson(guide, W1_GUIDE) || !before || !after
      || before.value !== 'other' || after.value !== 'quick_wash' || before.frameId === after.frameId) {
    throw new FamilyError('INVALID_INPUT');
  }
  for (const evidence of [before, after]) {
    if (typeof evidence.frameId !== 'string' || !requestIdPattern.test(evidence.frameId)
        || evidence.profileId !== W1_GUIDE.profile
        || (evidence.evidenceType !== 'camera_pixels' && evidence.evidenceType !== 'sample_pixels')) {
      throw new FamilyError('INVALID_INPUT');
    }
  }
  // Send only the metadata the reviewed transition requires.
  const evidenceFields = ({ frameId, profileId, value, evidenceType }: ReadingEvidence) => ({
    frameId, profileId, value, evidenceType,
  });
  return {
    operationId, title, tip, locale, guide: W1_GUIDE, confirmed: true,
    before: evidenceFields(before), after: evidenceFields(after),
  };
}

export function createFamilyClient(options: FamilyClientOptions) {
  async function request(path: string, accessToken: string, body?: Record<string, unknown>): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await options.fetch(`${options.url}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          apikey: options.publishableKey,
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
          'Cache-Control': 'no-store',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
        redirect: 'error',
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new FamilyError(httpErrors[response.status as keyof typeof httpErrors] ?? 'UNAVAILABLE');
      }
      return await response.json();
    } catch (error) {
      if (error instanceof FamilyError) throw error;
      throw new FamilyError(controller.signal.aborted ? 'TIMEOUT' : 'UNAVAILABLE');
    } finally {
      clearTimeout(timeout);
    }
  }

  async function invoke(
    accountId: string,
    operation: { op: 'list' | 'download' | 'publish' } & Record<string, unknown>,
  ) {
    if (!isFamilyId(accountId)) throw new FamilyError('AUTH_REQUIRED');
    const session = await options.authorize(accountId);
    // This demo has one household per account. RLS only exposes the caller's active memberships.
    const filters = new URLSearchParams({
      select: 'household_id,user_id,status',
      user_id: `eq.${accountId}`,
      status: 'eq.active',
      limit: '2',
    });
    const memberships = await request(`/rest/v1/memberships?${filters}`, session.accessToken);
    if (!Array.isArray(memberships)) throw new FamilyError('UNAVAILABLE');
    if (memberships.length !== 1) throw new FamilyError('ACCESS_DENIED');
    const membership: unknown = memberships[0];
    if (!isRecord(membership) || membership.user_id !== accountId || membership.status !== 'active'
        || !isFamilyId(membership.household_id)) throw new FamilyError('ACCESS_DENIED');

    await session.assertCurrent();
    const requestId = options.requestId();
    const response = await request('/functions/v1/routines', session.accessToken, {
      ...operation, requestId, householdId: membership.household_id,
    });
    await session.assertCurrent();
    if (!isRecord(response) || response.requestId !== requestId) throw new FamilyError('UNAVAILABLE');
    return response;
  }

  return {
    async list(accountId: string): Promise<FamilyRoutineSummary[]> {
      const response = await invoke(accountId, { op: 'list' });
      if (!Array.isArray(response.items)) throw new FamilyError('UNAVAILABLE');
      const seen = new Set<string>();
      return response.items.map((value) => {
        const item = readSummary(value);
        if (!item || seen.has(item.versionId)) throw new FamilyError('UNAVAILABLE');
        seen.add(item.versionId);
        return item;
      });
    },

    async publish(accountId: string, routine: LocalRoutine): Promise<FamilyPublication> {
      const response = await invoke(accountId, { op: 'publish', ...publishFields(accountId, routine) });
      const publication = readPublication(response);
      if (!publication || publication.contributor !== accountId
          || (routine.cloudVersionId !== null && routine.cloudVersionId !== publication.versionId)) {
        throw new FamilyError('UNAVAILABLE');
      }
      return publication;
    },

    async download(accountId: string, versionId: string): Promise<FamilyDownload> {
      if (!isFamilyId(versionId)) throw new FamilyError('INVALID_INPUT');
      const response = await invoke(accountId, { op: 'download', versionId: versionId.toLowerCase() });
      const item = readFamilyDownload(response);
      if (!item || item.versionId !== versionId.toLowerCase()) throw new FamilyError('UNAVAILABLE');
      return item;
    },
  };
}
