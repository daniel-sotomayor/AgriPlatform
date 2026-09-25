import { BadRequestException, UnauthorizedException, ConflictException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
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

  beforeEach(() => {
    service = new AuthService(jwtService as any);
    setGoogleConfig('test-client-id.apps.googleusercontent.com');
  });

  afterEach(() => {
    setGoogleConfig(undefined);
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('loguea con credenciales válidas', async () => {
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
  });

  describe('register', () => {
    it('rechaza email duplicado', async () => {
      await expect(
        service.register('daniel@agriplatform.com', 'secret123', 'Otro'),
      ).rejects.toThrow(ConflictException);
    });

    it('crea usuario nuevo y devuelve token', async () => {
      const res = await service.register('nuevo@test.com', 'secret123', 'Nuevo Usuario');
      expect(res.access_token).toBe('signed-jwt');
      expect(res.user.full_name).toBe('Nuevo Usuario');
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

      const user = (service as any).users.get('ana@gmail.com');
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

      const user = (service as any).users.get('daniel@agriplatform.com');
      expect(user.google_id).toBe('google-sub-daniel');
      expect(user.password_hash).not.toBeNull();

      const all = Array.from((service as any).users.values());
      expect(all.filter((u: any) => u.email === 'daniel@agriplatform.com')).toHaveLength(1);
    });

    it('rechaza correos de Google no verificados', async () => {
      mockVerifyIdToken({ sub: 'g-3', email: 'x@gmail.com', email_verified: false });
      await expect(service.loginWithGoogle('credential-valido')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
