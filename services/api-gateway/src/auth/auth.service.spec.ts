import { BadRequestException, UnauthorizedException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { AuthService } from './auth.service';

// typeorm/@nestjs/typeorm son ESM-only: Jest (CJS) no los parsea → stub local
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

class FakeUserRepo {
  users: any[] = [];
  findOne = jest.fn(async (opts: any) => {
    const where = opts.where;
    const match = (w: any) =>
      this.users.find((u) => Object.entries(w).every(([k, v]) => u[k] === v)) || null;
    if (Array.isArray(where)) {
      for (const w of where) {
        const found = match(w);
        if (found) return found;
      }
      return null;
    }
    return match(where);
  });
  create = jest.fn((obj: any) => ({ ...obj }));
  save = jest.fn(async (u: any) => {
    if (!u.id) {
      u.id = randomUUID();
      this.users.push(u);
    } else {
      const i = this.users.findIndex((x) => x.id === u.id);
      if (i >= 0) this.users[i] = u;
    }
    return u;
  });
}

describe('AuthService', () => {
  let service: AuthService;
  let repo: FakeUserRepo;
  const jwtService = { sign: jest.fn().mockReturnValue('signed-jwt') };

  const setGoogleConfig = (clientId: string | undefined) => {
    if (clientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = clientId;
  };

  const mockVerifyIdToken = (payload: any) => {
    const client = { verifyIdToken: jest.fn().mockResolvedValue({ getPayload: () => payload }) };
    (service as any).googleClient = client;
    return client;
  };

  beforeEach(async () => {
    repo = new FakeUserRepo();
    repo.users.push({
      id: randomUUID(),
      email: 'daniel@agriplatform.com',
      password_hash: await bcrypt.hash('Daniel.123', 4),
      full_name: 'Daniel',
      role: 'farmer',
      google_id: null,
      avatar: null,
      is_active: true,
      email_verified: true,
    });
    service = new AuthService(jwtService as any, repo as any);
    setGoogleConfig('test-client-id.apps.googleusercontent.com');
  });

  afterEach(() => {
    setGoogleConfig(undefined);
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('loguea con credenciales válidas (bcrypt)', async () => {
      const res = await service.login('daniel@agriplatform.com', 'Daniel.123');
      expect(res.access_token).toBe('signed-jwt');
      expect(res.user.email).toBe('daniel@agriplatform.com');
      expect(res.user.role).toBe('farmer');
    });

    it('rechaza contraseña incorrecta', async () => {
      await expect(service.login('daniel@agriplatform.com', 'mala')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rechaza email inexistente', async () => {
      await expect(service.login('nadie@test.com', 'x')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('register', () => {
    it('rechaza email duplicado', async () => {
      await expect(
        service.register('daniel@agriplatform.com', 'secret123', 'Otro'),
      ).rejects.toThrow(ConflictException);
    });

    it('crea usuario nuevo con hash bcrypt y devuelve token', async () => {
      const res = await service.register('nuevo@test.com', 'secret123', 'Nuevo Usuario');
      expect(res.access_token).toBe('signed-jwt');
      expect(res.user.full_name).toBe('Nuevo Usuario');

      const stored = repo.users.find((u) => u.email === 'nuevo@test.com');
      expect(stored).toBeDefined();
      expect(stored.password_hash).not.toBe('secret123');
      expect(await bcrypt.compare('secret123', stored.password_hash)).toBe(true);
    });
  });

  describe('changePassword', () => {
    it('cambia la contraseña con la actual correcta', async () => {
      const daniel = repo.users.find((u) => u.email === 'daniel@agriplatform.com');
      const res = await service.changePassword(daniel.id, 'Daniel.123', 'Nueva.456');
      expect(res.success).toBe(true);
      expect(await bcrypt.compare('Nueva.456', daniel.password_hash)).toBe(true);
      expect(await bcrypt.compare('Daniel.123', daniel.password_hash)).toBe(false);
    });

    it('rechaza la actual incorrecta', async () => {
      const daniel = repo.users.find((u) => u.email === 'daniel@agriplatform.com');
      await expect(service.changePassword(daniel.id, 'mala', 'Nueva.456')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('loginWithGoogle', () => {
    it('falla con BadRequest si GOOGLE_CLIENT_ID no está configurado', async () => {
      setGoogleConfig(undefined);
      await expect(service.loginWithGoogle('token-x'.repeat(10))).rejects.toThrow(
        BadRequestException,
      );
    });

    it('falla con Unauthorized si el token de Google es inválido', async () => {
      const client = { verifyIdToken: jest.fn().mockRejectedValue(new Error('bad token')) };
      (service as any).googleClient = client;
      await expect(service.loginWithGoogle('token-x'.repeat(10))).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('crea un usuario nuevo con google_id y sin contraseña', async () => {
      mockVerifyIdToken({
        sub: 'google-sub-1',
        email: 'ana@gmail.com',
        email_verified: true,
        name: 'Ana García',
        picture: 'https://img/ana.png',
      });

      const res = await service.loginWithGoogle('credential-valido');
      expect(res.access_token).toBe('signed-jwt');
      expect(res.user.email).toBe('ana@gmail.com');
      expect(res.user.full_name).toBe('Ana García');

      const user = repo.users.find((u) => u.email === 'ana@gmail.com');
      expect(user.google_id).toBe('google-sub-1');
      expect(user.password_hash).toBeNull();
      expect(user.role).toBe('farmer');
    });

    it('el usuario creado por Google NO puede entrar con contraseña', async () => {
      mockVerifyIdToken({ sub: 'g-2', email: 'sinpass@gmail.com', email_verified: true });
      await service.loginWithGoogle('credential-valido');
      await expect(service.login('sinpass@gmail.com', 'cualquiera')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('vincula Google a una cuenta existente por email sin duplicar', async () => {
      mockVerifyIdToken({
        sub: 'google-sub-daniel',
        email: 'daniel@agriplatform.com',
        email_verified: true,
        name: 'Daniel',
      });

      const res = await service.loginWithGoogle('credential-valido');
      expect(res.user.email).toBe('daniel@agriplatform.com');

      const user = repo.users.find((u) => u.email === 'daniel@agriplatform.com');
      expect(user.google_id).toBe('google-sub-daniel');
      expect(user.password_hash).not.toBeNull();

      expect(repo.users.filter((u) => u.email === 'daniel@agriplatform.com')).toHaveLength(1);
    });

    it('rechaza correos de Google no verificados', async () => {
      mockVerifyIdToken({ sub: 'g-3', email: 'x@gmail.com', email_verified: false });
      await expect(service.loginWithGoogle('credential-valido')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
