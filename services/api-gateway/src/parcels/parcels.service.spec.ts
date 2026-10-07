import { NotFoundException } from '@nestjs/common';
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
});
