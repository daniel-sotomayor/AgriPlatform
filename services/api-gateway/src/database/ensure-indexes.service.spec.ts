import { EnsureIndexesService } from './ensure-indexes.service';

describe('EnsureIndexesService', () => {
  const makeDataSource = () => ({
    query: jest.fn().mockResolvedValue(undefined),
  });

  it('aplica todos los statements idempotentes (CREATE INDEX/TABLE IF NOT EXISTS)', async () => {
    const ds = makeDataSource();
    const svc = new EnsureIndexesService(ds as any);
    await svc.onModuleInit();
    expect(ds.query).toHaveBeenCalledTimes(6);
    for (const [i, call] of ds.query.mock.calls.entries()) {
      expect(String(call[0])).toMatch(/^CREATE (INDEX|TABLE) IF NOT EXISTS/);
      expect(String(call[0]).length).toBeGreaterThan(0);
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
    expect(ds.query).toHaveBeenCalledTimes(6);
  });
});
