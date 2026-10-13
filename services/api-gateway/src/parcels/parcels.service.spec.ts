import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ParcelsService } from './parcels.service';

jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('typeorm', () => ({
  Repository: class Repository {},
  Entity: () => () => undefined,
  PrimaryGeneratedColumn: () => () => undefined,
  Column: () => () => undefined,
  CreateDateColumn: () => () => undefined,
  UpdateDateColumn: () => () => undefined,
  Index: () => () => undefined,
}));

class FakeParcelRepo {
  items: any[] = [];
  create = jest.fn((obj: any) => ({ ...obj }));
  save = jest.fn(async (m: any) => {
    if (!m.id) m.id = `id-${this.items.length + 1}`;
    this.items.push(m);
    return m;
  });
  find = jest.fn(async (opts: any) => {
    let rows = this.items.filter((m) => m.user_id === opts.where.user_id);
    if (opts.order?.created_at === 'DESC') rows = [...rows].reverse();
    return rows;
  });
  findAndCount = jest.fn(async (opts: any) => {
    let rows = this.items.filter((m) => m.user_id === opts.where.user_id);
    if (opts.order?.created_at === 'DESC') rows = [...rows].reverse();
    const total = rows.length;
    return [rows.slice(opts.skip, opts.skip + opts.take), total];
  });
  findOne = jest.fn(async (opts: any) => {
    const w = opts.where;
    return this.items.find((m) => Object.entries(w).every(([k, v]) => m[k] === v)) || null;
  });
  // G5: validación ST_IsValid + área ST_Area::geography (PostGIS). Se
  // re-configura por test según el caso (válido / inválido / sin PostGIS).
  query = jest.fn(async (): Promise<any[]> => [{ valid: true, reason: null, ha: 1.5 }]);
}

const makeService = () => {
  const repo = new FakeParcelRepo();
  for (let i = 0; i < 5; i++) {
    repo.items.push({ id: `p${i}`, user_id: 'u1', name: `Parcela ${i}` });
  }
  repo.items.push({ id: 'other', user_id: 'u2', name: 'Ajena' });
  return { service: new ParcelsService(repo as any), repo };
};

describe('ParcelsService', () => {
  describe('findAllByUser', () => {
    it('sin page/limit devuelve el array completo (contrato histórico)', async () => {
      const { service } = makeService();
      const result = await service.findAllByUser('u1');
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(5);
      expect((result as any[])[0].name).toBe('Parcela 4');
    });

    it('con page/limit pagina con take/skip y devuelve el envelope', async () => {
      const { service, repo } = makeService();
      const page2 = (await service.findAllByUser('u1', { page: 2, limit: 2 })) as any;
      expect(repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ take: 2, skip: 2 }),
      );
      expect(page2.items).toHaveLength(2);
      expect(page2.total).toBe(5);
      expect(page2.page).toBe(2);
      expect(page2.limit).toBe(2);
      expect(page2.pages).toBe(3);
    });

    it('solo limit usa la primera página', async () => {
      const { service, repo } = makeService();
      const res = (await service.findAllByUser('u1', { limit: 3 })) as any;
      expect(repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ take: 3, skip: 0 }),
      );
      expect(res.page).toBe(1);
      expect(res.items).toHaveLength(3);
    });

    it('recorta limit a 200 (máximo) y normaliza page', async () => {
      const { service, repo } = makeService();
      await service.findAllByUser('u1', { limit: 9999, page: 0 });
      expect(repo.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ take: 200, skip: 0 }),
      );
      await service.findAllByUser('u1', { limit: -5, page: -3 });
      expect(repo.findAndCount).toHaveBeenLastCalledWith(
        expect.objectContaining({ take: 1, skip: 0 }),
      );
    });

    it('los valores no numéricos no rompen el cálculo (NaN→defaults)', async () => {
      const { service } = makeService();
      const res = (await service.findAllByUser('u1', { page: NaN, limit: NaN })) as any;
      expect(res.page).toBe(1);
      expect(res.limit).toBe(50);
      expect(Number.isFinite(res.limit)).toBe(true);
    });

    it('solo ve parcelas del usuario', async () => {
      const { service } = makeService();
      const res = (await service.findAllByUser('u1', { limit: 50 })) as any;
      expect(res.items.every((p: any) => p.user_id === 'u1')).toBe(true);
      expect(res.total).toBe(5);
    });
  });

  describe('findOne', () => {
    it('parcela ajena o inexistente → NotFoundException', async () => {
      const { service } = makeService();
      await expect(service.findOne('other', 'u1')).rejects.toThrow(NotFoundException);
      await expect(service.findOne('nope', 'u1')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create/update con PostGIS (G5)', () => {
    const geom = {
      type: 'Polygon',
      coordinates: [
        [
          [-69.9, 10.4],
          [-69.89, 10.4],
          [-69.89, 10.41],
          [-69.9, 10.41],
          [-69.9, 10.4],
        ],
      ],
    };

    it('create usa el área geodésica devuelta por ST_Area', async () => {
      const { service, repo } = makeService();
      repo.query.mockResolvedValueOnce([{ valid: true, reason: null, ha: 1.5 }]);
      const parcel = await service.create('u1', { name: 'P', geometry: geom });
      expect(repo.query).toHaveBeenCalledWith(
        expect.stringContaining('ST_IsValid'),
        [JSON.stringify(geom)],
      );
      expect(parcel.area_ha).toBe(1.5);
    });

    it('create rechaza con 400 si ST_IsValid es false (devuelve el motivo)', async () => {
      const { service, repo } = makeService();
      repo.query.mockResolvedValueOnce([
        { valid: false, reason: 'Self-intersection', ha: 1.2 },
      ]);
      await expect(
        service.create('u1', { name: 'P', geometry: geom }),
      ).rejects.toThrow(BadRequestException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('create sin PostGIS (función inexistente) cae al cálculo planar', async () => {
      const { service, repo } = makeService();
      repo.query.mockRejectedValueOnce(
        new Error('function st_isvalid(geometry) does not exist'),
      );
      const parcel = await service.create('u1', { name: 'P', geometry: geom });
      expect(parcel.area_ha).toBeGreaterThan(0);
      expect(Number.isFinite(parcel.area_ha)).toBe(true);
    });

    it('create con geometría no parseable (error de SQL) → 400', async () => {
      const { service, repo } = makeService();
      repo.query.mockRejectedValueOnce(
        new Error('parse error - invalid geometry'),
      );
      await expect(
        service.create('u1', { name: 'P', geometry: geom }),
      ).rejects.toThrow(BadRequestException);
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('update con geometry revalida y recalcula el área', async () => {
      const { service, repo } = makeService();
      repo.query.mockResolvedValueOnce([{ valid: true, reason: null, ha: 2.25 }]);
      const updated = await service.update('p1', 'u1', { geometry: geom });
      expect(repo.query).toHaveBeenCalledWith(
        expect.stringContaining('ST_Area'),
        [JSON.stringify(geom)],
      );
      expect(updated.area_ha).toBe(2.25);
    });

    it('update sin geometry no consulta PostGIS', async () => {
      const { service, repo } = makeService();
      await service.update('p1', 'u1', { name: 'Renombrada' });
      expect(repo.query).not.toHaveBeenCalled();
    });
  });
});
