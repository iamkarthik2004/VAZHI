import assert from 'node:assert/strict';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { W1_GUIDE, type RoutineDraft } from '../contracts/guidance.ts';
import { openRoutineStore, type RoutineDatabase } from './routines.ts';

function sqliteAdapter(db: DatabaseSync): RoutineDatabase {
  return {
    async execAsync(sql) { db.exec(sql); },
    async runAsync(sql, ...params) { return db.prepare(sql).run(...params); },
    async getFirstAsync<T>(sql: string, ...params: SQLInputValue[]) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async getAllAsync<T>(sql: string, ...params: SQLInputValue[]) {
      return db.prepare(sql).all(...params) as T[];
    },
  };
}

const draft: RoutineDraft = {
  guide: W1_GUIDE,
  locale: 'ml-IN',
  title: 'Sunday wash',
  tip: 'Blue basket',
  before: { frameId: 'before', profileId: W1_GUIDE.profile, value: 'other', evidenceType: 'sample_pixels' },
  after: { frameId: 'after', profileId: W1_GUIDE.profile, value: 'quick_wash', evidenceType: 'sample_pixels' },
};

test('retry saves one original routine; a closed database can reopen it locally', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'vazhi-sqlite-'));
  const path = join(directory, 'routines.db');
  const identity = { accountId: 'owner', contributor: 'Test owner' };
  const timestamp = '2026-12-27T06:20:00.000Z';
  try {
    using first = new DatabaseSync(path);
    const store = await openRoutineStore(sqliteAdapter(first), () => true);
    const saved = await store.save(draft, identity, 'op', timestamp);
    assert.equal((await store.save({ ...draft, tip: 'retry' }, identity, 'op', timestamp)).tip, 'Blue basket');
    assert.equal((await store.list('owner')).length, 1);
    first.close();

    using reopened = new DatabaseSync(path);
    const replay = await openRoutineStore(sqliteAdapter(reopened), () => true);
    assert.deepEqual(await replay.open('owner', 'op'), saved);
    assert.equal(await replay.open('other-account', 'op'), null);
    assert.deepEqual(await replay.list('other-account'), []);
    await replay.save(draft, { accountId: 'other-account', contributor: 'Other' }, 'op', timestamp);
    await replay.clearAccount('owner');
    assert.deepEqual(await replay.list('owner'), []);
    assert.equal((await replay.list('other-account')).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('missing bundled resources prevent new saves and opening existing records', async () => {
  using db = new DatabaseSync(':memory:');
  let available = true;
  const store = await openRoutineStore(sqliteAdapter(db), () => available);
  const identity = { accountId: 'owner', contributor: 'Test owner' };
  await store.save(draft, identity, 'ready', '2026-12-27T06:20:00.000Z');
  available = false;
  await assert.rejects(store.save(draft, identity, 'incomplete', '2026-12-27T06:20:00.000Z'), { code: 'NOT_READY' });
  assert.equal(await store.open('owner', 'ready'), null);
  assert.deepEqual(await store.list('owner'), []);
  available = true;
  assert.equal((await store.list('owner')).length, 1);
});
