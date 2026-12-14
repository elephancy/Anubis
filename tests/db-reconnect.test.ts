import { afterEach, expect, it, vi } from 'vitest';
import { getDb } from '@/lib/db';

const { connect, db } = vi.hoisted(() => ({
  connect: vi.fn(),
  db: { collection: () => ({ createIndex: vi.fn().mockResolvedValue('ok') }) },
}));

vi.mock('mongodb', () => ({
  ServerApiVersion: { v1: '1' },
  MongoClient: class {
    connect = connect;
    db = () => db;
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('shares one failed connect, retries on the next request and caches success', async () => {
  vi.stubEnv('MONGODB_URI', 'mongodb://localhost/test');
  vi.stubGlobal('_mongoClientPromise', undefined);
  vi.stubGlobal('_mongoIndexesEnsured', false);
  connect.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  const first = await Promise.allSettled([getDb(), getDb()]);
  expect(first.map(result => result.status)).toEqual(['rejected', 'rejected']);
  expect(connect).toHaveBeenCalledTimes(1);
  await expect(getDb()).resolves.toBe(db);
  await expect(getDb()).resolves.toBe(db);
  expect(connect).toHaveBeenCalledTimes(2);
});
