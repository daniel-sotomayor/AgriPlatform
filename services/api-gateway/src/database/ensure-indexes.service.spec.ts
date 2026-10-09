import { EnsureIndexesService, INDEX_STATEMENTS } from './ensure-indexes.service';

describe('EnsureIndexesService', () => {
  const makeDataSource = () => ({
    query: jest.fn().mockResolvedValue(undefined),
  });

  it('aplica todos los statements idempotentes (CREATE/ALTER ... IF NOT EXISTS)', async () => {
    const ds = makeDataSource();
    const svc = new EnsureIndexesService(ds as any);
    await svc.onModuleInit();
    expect(ds.query).toHaveBeenCalledTimes(INDEX_STATEMENTS.length);
    for (const [i, call] of ds.query.mock.calls.entries()) {
      const sql = String(call[0]);
      expect(sql).toMatch(/IF NOT EXISTS/);
      expect(sql).toMatch(
        /^(CREATE (INDEX|TABLE)|ALTER TABLE "[a-z_]+" ADD COLUMN)/,
      );
      expect(sql.length).toBeGreaterThan(0);
      expect(i).toBeGreaterThanOrEqual(0);
    }
  });

  it('un statement que falla no impide aplicar los demás', async () => {
    const ds = makeDataSource();
    ds.query
      .mockRejectedValueOnce(new Error('relation does not exist'))
      .mockResolvedValue(undefined);
    const svc = new EnsureIndexesService(ds as any);
    await expect(svc.onModuleInit()).resolves.toBeUndefined();
    expect(ds.query).toHaveBeenCalledTimes(INDEX_STATEMENTS.length);
  });
});
