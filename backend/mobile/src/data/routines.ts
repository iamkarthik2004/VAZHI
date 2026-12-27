import type { Guide, RoutineDraft, SavedRoutine } from '../contracts/guidance.ts';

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

export async function openRoutineStore(
  db: RoutineDatabase,
  resourcesReady: (guide: Guide) => boolean,
) {
  await db.execAsync(schema);

  function restore(row: RoutineRow): SavedRoutine | null {
    try {
      const routine: SavedRoutine = JSON.parse(row.payload);
      return resourcesReady(routine.guide) ? routine : null;
    } catch {
      return null;
    }
  }

  return {
    async save(
      draft: RoutineDraft,
      identity: { accountId: string; contributor: string },
      operationId: string,
      confirmedAt: string,
    ): Promise<SavedRoutine> {
      if (!resourcesReady(draft.guide)) {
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
        const row = await db.getFirstAsync<RoutineRow>(
          `INSERT INTO vazhi_routines (account_id, operation_id, confirmed_at, payload)
           VALUES (?, ?, ?, ?)
           ON CONFLICT (account_id, operation_id) DO UPDATE SET payload = vazhi_routines.payload
           RETURNING payload`,
          routine.accountId,
          operationId,
          confirmedAt,
          JSON.stringify(routine),
        );
        if (!row) throw new RoutineError('SAVE_FAILED');
        return JSON.parse(row.payload) as SavedRoutine;
      } catch {
        throw new RoutineError('SAVE_FAILED');
      }
    },

    async list(accountId: string): Promise<SavedRoutine[]> {
      const rows = await db.getAllAsync<RoutineRow>(
        'SELECT payload FROM vazhi_routines WHERE account_id = ? ORDER BY confirmed_at DESC, operation_id',
        accountId,
      );
      return rows.map(restore).filter((routine) => routine !== null);
    },

    async open(accountId: string, id: string): Promise<SavedRoutine | null> {
      const row = await db.getFirstAsync<RoutineRow>(
        'SELECT payload FROM vazhi_routines WHERE account_id = ? AND operation_id = ?',
        accountId,
        id,
      );
      return row ? restore(row) : null;
    },

    async clearAccount(accountId: string): Promise<void> {
      await db.runAsync('DELETE FROM vazhi_routines WHERE account_id = ?', accountId);
    },
  };
}

export type RoutineStore = Awaited<ReturnType<typeof openRoutineStore>>;
