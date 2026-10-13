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
      // Los bloques DO $$ de G5 son idempotentes por condición (format_type),
      // no por IF NOT EXISTS; el resto de statements sí lo llevan.
      if (!sql.startsWith('DO $$')) {
        expect(sql).toMatch(/IF NOT EXISTS/);
      }
      expect(sql).toMatch(
        /^(CREATE (INDEX|TABLE|EXTENSION)|ALTER TABLE "[a-z_]+" ADD COLUMN|DO \$\$)/,
      );
      expect(sql.length).toBeGreaterThan(0);
      expect(i).toBeGreaterThanOrEqual(0);
    }
  });

  it('incluye la migración G5 a PostGIS (extensión, pasos condicionales, GIST)', async () => {
    const ds = makeDataSource();
    const svc = new EnsureIndexesService(ds as any);
    await svc.onModuleInit();
    const sqls = ds.query.mock.calls.map((c) => String(c[0]));
    expect(sqls.some((s) => s.startsWith('CREATE EXTENSION IF NOT EXISTS postgis'))).toBe(true);
    // Secuencia tolerante: jsonb→text, validación por fila, text→geometry
    expect(sqls.some((s) => s.includes('geometry TYPE text USING (geometry::text)'))).toBe(true);
    expect(sqls.some((s) => s.includes('ST_GeomFromGeoJSON') && s.includes('EXCEPTION'))).toBe(true);
    expect(sqls.some((s) => s.includes('geometry(Geometry, 4326)'))).toBe(true);
    expect(
      sqls.some((s) => s.includes('IDX_parcels_geometry_gist') && s.includes('GIST')),
    ).toBe(true);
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
