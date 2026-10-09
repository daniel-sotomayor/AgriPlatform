// @nestjs/typeorm v11 es ESM puro y rompe ts-jest/CJS. Lo stubeamos antes del import.
jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
  getRepositoryToken: (t: any) => t,
  TypeOrmModule: { forFeature: () => ({ module: class {} }) },
}));

import { AlertsService } from './alerts.service';
import { Alert } from '../../database/alert.entity';

// Cadena queryBuilder simulada.
function makeQb() {
  return {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([]),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    whereInIds: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue(undefined),
  };
}

function makeService(repoOverrides: any = {}) {
  const qb = makeQb();
  const repo = {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
    ...repoOverrides,
  };
  // constructor(httpService, cacheService, alertsRepo) — http/cache no se usan aquí
  const service = new AlertsService({} as any, {} as any, repo as any);
  return { service, repo, qb };
}

describe('AlertsService (métodos nuevos D2)', () => {
  describe('getUnnotifiedAlerts', () => {
    it('filtra por notified_at NULL, severidad y no dismisseada', async () => {
      const { service, qb } = makeService();
      await service.getUnnotifiedAlerts();
      expect(qb.andWhere).toHaveBeenCalledWith('a.notified_at IS NULL');
      expect(qb.andWhere).toHaveBeenCalledWith(
        'a.severity IN (:...severities)',
        expect.objectContaining({ severities: ['critical', 'warning'] }),
      );
      expect(qb.andWhere).toHaveBeenCalledWith('a.is_dismissed = false');
      expect(qb.getMany).toHaveBeenCalled();
    });

    it('usa lookback de 24h por defecto y respeta el custom', async () => {
      const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1_000_000_000_000);
      const { service, qb } = makeService();

      await service.getUnnotifiedAlerts();
      expect(qb.where).toHaveBeenCalledWith('a.created_at >= :since', {
        since: new Date(1_000_000_000_000 - 24 * 60 * 60 * 1000),
      });

      await service.getUnnotifiedAlerts(60 * 60 * 1000);
      expect(qb.where).toHaveBeenLastCalledWith('a.created_at >= :since', {
        since: new Date(1_000_000_000_000 - 60 * 60 * 1000),
      });
      nowSpy.mockRestore();
    });
  });

  describe('markNotified', () => {
    it('no ejecuta nada con lista vacía', async () => {
      const { service, qb } = makeService();
      await service.markNotified([]);
      expect(qb.update).not.toHaveBeenCalled();
    });

    it('actualiza notified_at a now() con los ids', async () => {
      const { service, qb } = makeService();
      await service.markNotified(['a1', 'a2']);
      expect(qb.update).toHaveBeenCalledWith(Alert);
      expect(qb.set).toHaveBeenCalledWith({ notified_at: expect.any(Function) });
      expect(qb.whereInIds).toHaveBeenCalledWith(['a1', 'a2']);
      expect(qb.execute).toHaveBeenCalled();
    });
  });

  describe('markAsRead', () => {
    it('marca como leída si no lo está', async () => {
      const alert = { id: 'a1', is_read: false };
      const { service, repo } = makeService({
        findOne: jest.fn().mockResolvedValue(alert),
        save: jest.fn().mockResolvedValue(alert),
      });
      const result = await service.markAsRead('a1');
      expect(result).toEqual({ success: true });
      expect(alert.is_read).toBe(true);
      expect(repo.save).toHaveBeenCalledWith(alert);
    });

    it('no re-guarda si ya está leída', async () => {
      const alert = { id: 'a1', is_read: true };
      const { service, repo } = makeService({
        findOne: jest.fn().mockResolvedValue(alert),
      });
      const result = await service.markAsRead('a1');
      expect(result).toEqual({ success: true });
      expect(repo.save).not.toHaveBeenCalled();
    });

    it('devuelve success:false si la alerta no existe', async () => {
      const { service } = makeService({ findOne: jest.fn().mockResolvedValue(null) });
      const result = await service.markAsRead('nope');
      expect(result).toEqual({ success: false });
    });
  });
});
