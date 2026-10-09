// @nestjs/typeorm v11 es ESM puro y rompe ts-jest/CJS. Lo stubeamos antes del
// import para que los specs no dependan del runtime ESM real.
jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
  getRepositoryToken: (t: any) => t,
  TypeOrmModule: { forFeature: () => ({ module: class {} }) },
}));

import { AlertsScheduler, centroid } from './alerts.scheduler';

// Construye el scheduler a mano (sin TestingModule) para evitar el ESM de
// @nestjs/typeorm en Jest. Todas las dependencias son mocks planos.
function makeScheduler(overrides: any = {}) {
  const alertsService = {
    checkAlerts: jest.fn().mockResolvedValue([]),
    getUnnotifiedAlerts: jest.fn().mockResolvedValue([]),
    markNotified: jest.fn().mockResolvedValue(undefined),
    ...overrides.alertsService,
  };
  const emailService = {
    sendAlertEmail: jest.fn().mockResolvedValue(true),
    ...overrides.emailService,
  };
  const parcelsRepo = { find: jest.fn().mockResolvedValue(overrides.parcels ?? [parcel]) };
  // Respeta el filtro where:{is_active:true} que aplica el scheduler en producción.
  const allUsers = overrides.users ?? [user];
  const usersRepo = {
    find: jest.fn().mockImplementation((opts: any) => {
      if (opts?.where?.is_active === true) {
        return Promise.resolve(allUsers.filter((u: any) => u.is_active));
      }
      return Promise.resolve(allUsers);
    }),
  };
  const httpService = {
    getClimateServiceUrl: jest.fn().mockReturnValue('http://climate:8001'),
    get: jest.fn().mockResolvedValue({
      current: {
        temperature_2m: 22,
        humidity_2m: 60,
        wind_speed_2m: 3,
        precipitation_mm: 0,
      },
    }),
  };
  const config = { get: jest.fn().mockReturnValue('true') };

  const scheduler = new AlertsScheduler(
    config as any,
    httpService as any,
    alertsService as any,
    emailService as any,
    parcelsRepo as any,
    usersRepo as any,
  );
  return { scheduler, alertsService, emailService, parcelsRepo, usersRepo, httpService, config };
}

const parcel = {
  id: 'p1',
  user_id: 'u1',
  name: 'Parcela Test',
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [-74.1, 4.6],
        [-74.0, 4.6],
        [-74.0, 4.7],
        [-74.1, 4.7],
        [-74.1, 4.6],
      ],
    ],
  },
};

const user = {
  id: 'u1',
  email: 'test@example.com',
  full_name: 'Test User',
  is_active: true,
  email_verified: true,
};

describe('AlertsScheduler', () => {
  describe('runOnce', () => {
    it('procesa parcelas y no falla si no hay alertas', async () => {
      const { scheduler, alertsService } = makeScheduler();
      const result = await scheduler.runOnce();
      expect(result.parcels).toBe(1);
      expect(result.processed).toBe(1);
      expect(result.failed).toBe(0);
      expect(result.newAlerts).toBe(0);
      expect(result.emailsSent).toBe(0);
      expect(alertsService.checkAlerts).toHaveBeenCalledTimes(1);
    });

    it('omite parcelas de usuarios inactivos', async () => {
      const { scheduler, alertsService } = makeScheduler({
        users: [{ ...user, is_active: false }],
      });
      const result = await scheduler.runOnce();
      expect(result.processed).toBe(0);
      expect(alertsService.checkAlerts).not.toHaveBeenCalled();
    });

    it('envía email y marca notified cuando hay alertas sin notificar', async () => {
      const alert = {
        id: 'a1',
        user_id: 'u1',
        parcel_id: 'p1',
        type: 'frost_risk',
        severity: 'critical',
        title: 'Helada',
        message: 'Temperatura baja',
        recommendation: 'Proteja',
        is_dismissed: false,
        notified_at: null,
      };
      const { scheduler, emailService, alertsService } = makeScheduler({
        alertsService: { getUnnotifiedAlerts: jest.fn().mockResolvedValue([alert]) },
      });

      const result = await scheduler.runOnce();

      expect(emailService.sendAlertEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@example.com',
          fullName: 'Test User',
          parcelName: 'Parcela Test',
          alerts: [expect.objectContaining({ severity: 'critical', title: 'Helada' })],
        }),
      );
      expect(result.emailsSent).toBe(1);
      expect(alertsService.markNotified).toHaveBeenCalledWith(['a1']);
    });

    it('NO marca notified si el envío falla (permite reintento)', async () => {
      const alert = {
        id: 'a2',
        user_id: 'u1',
        parcel_id: 'p1',
        severity: 'warning',
        title: 'Humedad',
        message: 'Baja',
        recommendation: null,
      };
      const { scheduler, emailService, alertsService } = makeScheduler({
        emailService: { sendAlertEmail: jest.fn().mockResolvedValue(false) },
        alertsService: { getUnnotifiedAlerts: jest.fn().mockResolvedValue([alert]) },
      });

      const result = await scheduler.runOnce();
      expect(result.emailsSent).toBe(0);
      expect(alertsService.markNotified).toHaveBeenCalledWith([]);
    });

    it('cuenta fallos sin abortar el ciclo', async () => {
      const { scheduler } = makeScheduler({
        alertsService: { checkAlerts: jest.fn().mockRejectedValue(new Error('climate down')) },
      });
      const result = await scheduler.runOnce();
      expect(result.failed).toBe(1);
      expect(result.processed).toBe(0);
    });

    it('salta parcelas sin geometría válida', async () => {
      const { scheduler, alertsService } = makeScheduler({
        parcels: [{ ...parcel, geometry: null }],
      });
      const result = await scheduler.runOnce();
      expect(result.processed).toBe(0);
      expect(alertsService.checkAlerts).not.toHaveBeenCalled();
    });

    it('no envía emails si el usuario no tiene email', async () => {
      const alert = {
        id: 'a3',
        user_id: 'u1',
        parcel_id: 'p1',
        severity: 'critical',
        title: 'Helada',
        message: 'x',
        recommendation: null,
      };
      const { scheduler, emailService } = makeScheduler({
        users: [{ ...user, email: '' }],
        alertsService: { getUnnotifiedAlerts: jest.fn().mockResolvedValue([alert]) },
      });
      const result = await scheduler.runOnce();
      expect(emailService.sendAlertEmail).not.toHaveBeenCalled();
      expect(result.emailsSent).toBe(0);
    });
  });

  describe('centroid', () => {
    it('calcula el centroide de un Polygon', () => {
      const c = centroid(parcel.geometry);
      expect(c).not.toBeNull();
      expect(c!.lat).toBeCloseTo(4.65, 5);
      expect(c!.lon).toBeCloseTo(-74.05, 5);
    });

    it('soporta MultiPolygon', () => {
      const c = centroid({ type: 'MultiPolygon', coordinates: [parcel.geometry.coordinates] });
      expect(c).not.toBeNull();
      expect(c!.lat).toBeCloseTo(4.65, 5);
    });

    it('devuelve null con geometría inválida', () => {
      expect(centroid(null)).toBeNull();
      expect(centroid({})).toBeNull();
      expect(centroid({ type: 'Polygon', coordinates: [] })).toBeNull();
      expect(centroid({ type: 'Point', coordinates: [0, 0] })).toBeNull();
    });
  });
});
