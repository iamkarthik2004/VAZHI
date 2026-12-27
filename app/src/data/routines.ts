import type { Guide, RoutineDraft, SavedRoutine } from '../contracts/guidance.ts';
import { isFamilyId, readFamilyDownload, type FamilyDownload } from './family.ts';

type Parameter = string | number | null;

export interface RoutineDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: Parameter[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, ...params: Parameter[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: Parameter[]): Promise<T[]>;
}

interface RoutineRow {
  payload: string;
}

export interface DownloadedRoutine extends Omit<FamilyDownload, 'versionId'> {
  source: 'downloaded';
  id: string;
  accountId: string;
  cloudVersionId: string;
}

export type LocalRoutine = (SavedRoutine & { source?: never }) | DownloadedRoutine;

export class RoutineError extends Error {
  readonly code: 'NOT_READY' | 'SAVE_FAILED';

  constructor(code: 'NOT_READY' | 'SAVE_FAILED') {
    super(code);
    this.code = code;
  }
}

const schema = `
  CREATE TABLE IF NOT EXISTS vazhi_routines (
    account_id TEXT NOT NULL,
    operation_id TEXT NOT NULL,
    confirmed_at TEXT NOT NULL,
    payload TEXT NOT NULL,
    PRIMARY KEY (account_id, operation_id)
  );
`;

const downloadPrefix = 'family:';

export async function openRoutineStore(
  db: RoutineDatabase,
  resourcesReady: (guide: Guide) => boolean,
) {
  await db.execAsync(schema);

  function restore(row: RoutineRow, accountId: string): LocalRoutine | null {
    try {
      const routine: LocalRoutine = JSON.parse(row.payload);
      return routine?.accountId === accountId && resourcesReady(routine.guide) ? routine : null;
    } catch {
      return null;
    }
  }

  async function insert(routine: LocalRoutine, orderedAt: string): Promise<LocalRoutine> {
    const row = await db.getFirstAsync<RoutineRow>(
      `INSERT INTO vazhi_routines (account_id, operation_id, confirmed_at, payload)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (account_id, operation_id) DO UPDATE SET payload = vazhi_routines.payload
       RETURNING payload`,
      routine.accountId,
      routine.id,
      orderedAt,
      JSON.stringify(routine),
    );
    const stored = row && restore(row, routine.accountId);
    if (!stored) throw new RoutineError('SAVE_FAILED');
    return stored;
  }

  return {
    async save(
      draft: RoutineDraft,
      identity: { accountId: string; contributor: string },
      operationId: string,
      confirmedAt: string,
    ): Promise<SavedRoutine> {
      if (!resourcesReady(draft.guide) || operationId.startsWith(downloadPrefix)) {
        throw new RoutineError('NOT_READY');
      }
      const routine: SavedRoutine = {
        ...draft,
        ...identity,
        id: operationId,
        operationId,
        confirmedAt,
        cloudVersionId: null,
      };
      // A single atomic statement creates or returns the existing operation.
      // The no-op update preserves the complete first record on retries.
      try {
        const stored = await insert(routine, confirmedAt);
        if (stored.source === 'downloaded') throw new RoutineError('SAVE_FAILED');
        return stored;
      } catch {
        throw new RoutineError('SAVE_FAILED');
      }
    },

    async saveDownloaded(accountId: string, download: FamilyDownload): Promise<DownloadedRoutine> {
      const item = readFamilyDownload(download);
      if (!isFamilyId(accountId) || !item || !resourcesReady(item.guide)) {
        throw new RoutineError('NOT_READY');
      }
      const { versionId, ...content } = item;
      const cloudVersionId = versionId.toLowerCase();
      const routine: DownloadedRoutine = {
        ...content, source: 'downloaded', accountId, cloudVersionId, id: `${downloadPrefix}${cloudVersionId}`,
      };
      try {
        // The download has no local confirmation timestamp. Sort it by its cloud creation time.
        const stored = await insert(routine, item.createdAt);
        if (stored.source !== 'downloaded') throw new RoutineError('SAVE_FAILED');
        return stored;
      } catch {
        throw new RoutineError('SAVE_FAILED');
      }
    },

    async markPublished(accountId: string, id: string, versionId: string): Promise<SavedRoutine> {
      if (!isFamilyId(accountId) || !isFamilyId(id) || !isFamilyId(versionId)) {
        throw new RoutineError('NOT_READY');
      }
      try {
        const cloudVersionId = versionId.toLowerCase();
        const row = await db.getFirstAsync<RoutineRow>(
          `UPDATE vazhi_routines
           SET payload = json_set(payload, '$.cloudVersionId', ?)
           WHERE account_id = ? AND operation_id = ?
             AND (json_extract(payload, '$.cloudVersionId') IS NULL
               OR json_extract(payload, '$.cloudVersionId') = ?)
           RETURNING payload`,
          cloudVersionId, accountId, id, cloudVersionId,
        );
        const routine = row && restore(row, accountId);
        if (!routine || routine.source === 'downloaded') throw new RoutineError('SAVE_FAILED');
        return routine;
      } catch {
        throw new RoutineError('SAVE_FAILED');
      }
    },

    async list(accountId: string): Promise<LocalRoutine[]> {
      const rows = await db.getAllAsync<RoutineRow>(
        'SELECT payload FROM vazhi_routines WHERE account_id = ? ORDER BY confirmed_at DESC, operation_id',
        accountId,
      );
      return rows.map((row) => restore(row, accountId)).filter((routine) => routine !== null);
    },

    async open(accountId: string, id: string): Promise<LocalRoutine | null> {
      const row = await db.getFirstAsync<RoutineRow>(
        'SELECT payload FROM vazhi_routines WHERE account_id = ? AND operation_id = ?',
        accountId,
        id,
      );
      return row ? restore(row, accountId) : null;
    },

    async clearAccount(accountId: string): Promise<void> {
      await db.runAsync('DELETE FROM vazhi_routines WHERE account_id = ?', accountId);
    },
  };
}

export type RoutineStore = Awaited<ReturnType<typeof openRoutineStore>>;
