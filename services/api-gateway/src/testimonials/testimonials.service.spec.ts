import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TestimonialsService } from './testimonials.service';

jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('typeorm', () => ({
  Repository: class Repository {},
  Entity: () => () => undefined,
  PrimaryGeneratedColumn: () => () => undefined,
  Column: () => () => undefined,
  CreateDateColumn: () => () => undefined,
  Index: () => () => undefined,
}));

class FakeTestimonialRepo {
  items: any[] = [];
  create = jest.fn((obj: any) => ({ ...obj }));
  save = jest.fn(async (m: any) => {
    if (!m.id) m.id = `t-${this.items.length + 1}`;
    if (!m.created_at) m.created_at = new Date();
    this.items.push(m);
    return m;
  });
  count = jest.fn(async (opts: any) => {
    const w = opts?.where ?? {};
    return this.items.filter((m) => Object.entries(w).every(([k, v]) => m[k] === v)).length;
  });
  find = jest.fn(async (opts: any) => {
    const rows = [...this.items];
    if (opts?.order?.created_at === 'DESC') rows.reverse();
    return rows.slice(0, opts?.take ?? rows.length);
  });
  findOne = jest.fn(async (opts: any) => {
    const w = opts.where;
    return this.items.find((m) => Object.entries(w).every(([k, v]) => m[k] === v)) || null;
  });
  delete = jest.fn(async (opts: any) => {
    this.items = this.items.filter((m) => m.id !== opts.id);
    return { affected: 1 };
  });
}

const makeService = () => {
  const repo = new FakeTestimonialRepo();
  return { service: new TestimonialsService(repo as any), repo };
};

describe('TestimonialsService', () => {
  describe('create', () => {
    it('crea un testimonio válido y no expone user_id', async () => {
      const { service } = makeService();
      const res = await service.create('u1', {
        content: 'La calculadora de riego me salvó la temporada.',
        rating: 9,
        is_anonymous: false,
        author_name: 'María',
      });
      expect(res.id).toBeTruthy();
      expect(res.rating).toBe(9);
      expect(res.author_name).toBe('María');
      expect((res as any).user_id).toBeUndefined();
    });

    it('rechaza rating fuera de 1..10', async () => {
      const { service } = makeService();
      await expect(
        service.create('u1', { content: 'Texto suficientemente largo', rating: 0 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.create('u1', { content: 'Texto suficientemente largo', rating: 11 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.create('u1', { content: 'Texto suficientemente largo', rating: 3.5 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('valida la longitud del contenido', async () => {
      const { service } = makeService();
      await expect(
        service.create('u1', { content: 'corto', rating: 8 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.create('u1', { content: 'x'.repeat(601), rating: 8 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('limita a 3 testimonios por usuario', async () => {
      const { service, repo } = makeService();
      for (let i = 0; i < 3; i++) {
        await service.create('u1', { content: `Testimonio número ${i} suficiente`, rating: 8 });
      }
      expect(repo.items).toHaveLength(3);
      await expect(
        service.create('u1', { content: 'Cuarto testimonio demasiado largo', rating: 8 }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('anónimo guarda author_name null', async () => {
      const { service } = makeService();
      const res = await service.create('u1', {
        content: 'Testimonio anónimo suficientemente largo',
        rating: 7,
        is_anonymous: true,
        author_name: 'NoDeberiaGuardarse',
      });
      expect(res.author_name).toBeNull();
      expect(res.is_anonymous).toBe(true);
    });
  });

  describe('listPublic', () => {
    it('oculta user_id, oculta nombre si anónimo y marca mine', async () => {
      const { service, repo } = makeService();
      await service.create('u1', { content: 'De María, público ok', rating: 9, author_name: 'María' });
      await service.create('u2', { content: 'De anónimo, más largo', rating: 6, is_anonymous: true });
      const rows = await service.listPublic('u1');
      expect(rows).toHaveLength(2);
      const mine = rows.find((r: any) => r.mine);
      const anon = rows.find((r: any) => r.is_anonymous);
      expect(mine?.author_name).toBe('María');
      expect(anon?.author_name).toBeNull();
      expect((mine as any).user_id).toBeUndefined();
      expect((anon as any).mine).toBe(false);
      expect(repo.find).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('el dueño puede borrar el suyo', async () => {
      const { service, repo } = makeService();
      const created = await service.create('u1', { content: 'Para borrar, suficiente', rating: 5 });
      const res = await service.remove('u1', created.id);
      expect(res.deleted).toBe(true);
      expect(repo.items).toHaveLength(0);
    });

    it('un testimonio ajeno lanza NotFound', async () => {
      const { service } = makeService();
      const created = await service.create('u1', { content: 'Ajeno, no se puede borrar', rating: 5 });
      await expect(service.remove('u2', created.id)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
