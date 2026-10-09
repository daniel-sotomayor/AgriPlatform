import {
  BadRequestException,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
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
  delete = jest.fn(async (criteria: any) => {
    const before = this.users.length;
    this.users = this.users.filter(
      (u) => !Object.entries(criteria).every(([k, v]) => u[k] === v),
    );
    return { affected: before - this.users.length };
  });
}

class FakeParcelsRepo {
  parcels: any[] = [];
  find = jest.fn(async (opts: any) =>
    opts?.where
      ? this.parcels.filter((p: any) =>
          Object.entries(opts.where).every(([k, v]) => p[k] === v),
        )
      : this.parcels,
  );
  delete = jest.fn(async (criteria: any) => {
    const before = this.parcels.length;
    this.parcels = this.parcels.filter(
      (p) => !Object.entries(criteria).every(([k, v]) => p[k] === v),
    );
    return { affected: before - this.parcels.length };
  });
}

class FakePaymentMethodsRepo {
  methods: any[] = [];
  find = jest.fn(async (opts: any) =>
    opts?.where
      ? this.methods.filter((m: any) =>
          Object.entries(opts.where).every(([k, v]) => m[k] === v),
        )
      : this.methods,
  );
  delete = jest.fn(async (criteria: any) => {
    const before = this.methods.length;
    this.methods = this.methods.filter(
      (m) => !Object.entries(criteria).every(([k, v]) => m[k] === v),
    );
    return { affected: before - this.methods.length };
  });
}

class FakePaymentIntentsRepo {
  intents: any[] = [];
  find = jest.fn(async (opts: any) =>
    opts?.where
      ? this.intents.filter((i: any) =>
          Object.entries(opts.where).every(([k, v]) => i[k] === v),
        )
      : this.intents,
  );
}

describe('AuthService', () => {
  let service: AuthService;
  let repo: FakeUserRepo;
  let parcelsRepo: FakeParcelsRepo;
  let paymentsRepo: FakePaymentMethodsRepo;
  let paymentIntentsRepo: FakePaymentIntentsRepo;
  // Round-trip JWT simulado: sign() registra el payload y verify() lo devuelve,
  // igual que el JwtService real (mismo secreto para firma y verificación).
  const setupTokenStore = new Map<string, any>();
  let setupTokenSeq = 0;
  const jwtService = {
    sign: jest.fn((payload: any) => {
      if (payload?.purpose === 'google-setup') {
        const token = `setup-jwt-${++setupTokenSeq}`;
        setupTokenStore.set(token, payload);
        return token;
      }
      return 'signed-jwt';
    }),
    verify: jest.fn((token: string) => {
      if (setupTokenStore.has(token)) return setupTokenStore.get(token);
      throw new Error('jwt invalid');
    }),
  };

  const setGoogleConfig = (clientId: string | undefined) => {
    if (clientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = clientId;
  };

  // Fake de EmailService: registra los correos enviados sin tocar SMTP.
  const emailService = {
    sendVerificationEmail: jest.fn().mockResolvedValue(true),
    sendPasswordResetEmail: jest.fn().mockResolvedValue(true),
    sendWelcomeEmail: jest.fn().mockResolvedValue(true),
    isConfigured: true,
  };

  const mockVerifyIdToken = (payload: any) => {
    const client = { verifyIdToken: jest.fn().mockResolvedValue({ getPayload: () => payload }) };
    (service as any).googleClient = client;
    return client;
  };

  beforeEach(async () => {
    repo = new FakeUserRepo();
    parcelsRepo = new FakeParcelsRepo();
    paymentsRepo = new FakePaymentMethodsRepo();
    paymentIntentsRepo = new FakePaymentIntentsRepo();
    setupTokenStore.clear();
    emailService.sendVerificationEmail.mockClear();
    emailService.sendPasswordResetEmail.mockClear();
    emailService.sendWelcomeEmail.mockClear();
    repo.users.push({
      id: randomUUID(),
      email: 'daniel@agriplatform.com',
      password_hash: await bcrypt.hash('Daniel.123', 4),
      full_name: 'Daniel',
      role: 'farmer',
      google_id: null,
      phone: null,
      avatar: null,
      is_active: true,
      email_verified: true,
    });
    service = new AuthService(
      jwtService as any,
      emailService as any,
      repo as any,
      parcelsRepo as any,
      paymentsRepo as any,
      paymentIntentsRepo as any,
    );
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

    it('register guarda token de verificación y envía el correo (email_verified=false)', async () => {
      const res: any = await service.register('verificar@test.com', 'secret123', 'Verifica');
      expect(res.user.email_verified).toBe(false);

      const stored = repo.users.find((u) => u.email === 'verificar@test.com')!;
      expect(stored.verification_token).toBeTruthy();
      expect(stored.verification_token).toHaveLength(64); // randomBytes(32).hex
      expect(stored.verification_expires_at!.getTime()).toBeGreaterThan(Date.now());
      expect(emailService.sendVerificationEmail).toHaveBeenCalledWith(
        'verificar@test.com',
        'Verifica',
        stored.verification_token,
      );
    });
  });

  describe('verifyEmail / resendVerification', () => {
    const registerNew = async (email: string) => {
      await service.register(email, 'secret123', 'Usuario Nuevo');
      return repo.users.find((u) => u.email === email)!;
    };

    it('verifica el correo con el token válido y limpia el token', async () => {
      const user = await registerNew('ok@test.com');
      const res: any = await service.verifyEmail(user.verification_token!);
      expect(res.success).toBe(true);
      expect(res.email).toBe('ok@test.com');

      const stored = repo.users.find((u) => u.email === 'ok@test.com')!;
      expect(stored.email_verified).toBe(true);
      expect(stored.verification_token).toBeNull();
      expect(stored.verification_expires_at).toBeNull();
      expect(emailService.sendWelcomeEmail).toHaveBeenCalledWith('ok@test.com', 'Usuario Nuevo');
    });

    it('rechaza token inválido o inexistente', async () => {
      await expect(service.verifyEmail('f'.repeat(64))).rejects.toThrow(BadRequestException);
    });

    it('rechaza token expirado', async () => {
      const user = await registerNew('exp@test.com');
      user.verification_expires_at = new Date(Date.now() - 1000);
      await expect(service.verifyEmail(user.verification_token!)).rejects.toThrow(
        BadRequestException,
      );
      expect(repo.users.find((u) => u.email === 'exp@test.com')!.email_verified).toBe(false);
    });

    it('resendVerification genera token nuevo y envía correo (no revela si existe)', async () => {
      const user = await registerNew('resend@test.com');
      const oldToken = user.verification_token;
      const res: any = await service.resendVerification('resend@test.com');
      expect(res.success).toBe(true);

      const stored = repo.users.find((u) => u.email === 'resend@test.com')!;
      expect(stored.verification_token).not.toBe(oldToken);
      expect(emailService.sendVerificationEmail).toHaveBeenCalledTimes(2); // registro + resend
    });

    it('resendVerification responde genérico con correo inexistente (sin error)', async () => {
      const res: any = await service.resendVerification('nadie@test.com');
      expect(res.success).toBe(true);
      expect(emailService.sendVerificationEmail).not.toHaveBeenCalled();
    });
  });

  describe('forgotPassword / resetPassword', () => {
    const registerNew = async (email: string) => {
      await service.register(email, 'secret123', 'Usuario');
      return repo.users.find((u) => u.email === email)!;
    };

    it('forgotPassword guarda token y envía correo de reset', async () => {
      const user = await registerNew('forgot@test.com');
      const res: any = await service.forgotPassword('forgot@test.com');
      expect(res.success).toBe(true);

      const stored = repo.users.find((u) => u.email === 'forgot@test.com')!;
      expect(stored.reset_token).toBeTruthy();
      expect(stored.reset_token).not.toBe(user.verification_token);
      expect(stored.reset_expires_at!.getTime()).toBeGreaterThan(Date.now());
      expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        'forgot@test.com',
        'Usuario',
        stored.reset_token,
      );
    });

    it('forgotPassword responde genérico con correo inexistente', async () => {
      const res: any = await service.forgotPassword('nadie@test.com');
      expect(res.success).toBe(true);
      expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('resetPassword aplica la nueva contraseña y limpia el token', async () => {
      const user = await registerNew('reset@test.com');
      await service.forgotPassword('reset@test.com');
      const token = repo.users.find((u) => u.email === 'reset@test.com')!.reset_token!;

      const res: any = await service.resetPassword(token, 'NuevaClave.1');
      expect(res.success).toBe(true);

      const stored = repo.users.find((u) => u.email === 'reset@test.com')!;
      expect(await bcrypt.compare('NuevaClave.1', stored.password_hash)).toBe(true);
      expect(await bcrypt.compare('secret123', stored.password_hash)).toBe(false);
      expect(stored.reset_token).toBeNull();
      expect(stored.reset_expires_at).toBeNull();

      // La nueva clave abre sesión
      await expect(service.login('reset@test.com', 'NuevaClave.1')).resolves.toBeTruthy();
    });

    it('resetPassword rechaza token expirado y no cambia la contraseña', async () => {
      const user = await registerNew('exp-reset@test.com');
      await service.forgotPassword('exp-reset@test.com');
      const stored = repo.users.find((u) => u.email === 'exp-reset@test.com')!;
      stored.reset_expires_at = new Date(Date.now() - 1000);

      await expect(service.resetPassword(stored.reset_token!, 'NuevaClave.1')).rejects.toThrow(
        BadRequestException,
      );
      expect(await bcrypt.compare('secret123', stored.password_hash)).toBe(true);
    });

    it('resetPassword rechaza token inexistente', async () => {
      await expect(service.resetPassword('f'.repeat(64), 'NuevaClave.1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('el token de reset es de un solo uso (no sirve dos veces)', async () => {
      await registerNew('una-vez@test.com');
      await service.forgotPassword('una-vez@test.com');
      const token = repo.users.find((u) => u.email === 'una-vez@test.com')!.reset_token!;

      await service.resetPassword(token, 'Primera.123');
      await expect(service.resetPassword(token, 'Segunda.123')).rejects.toThrow(
        BadRequestException,
      );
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

    it('primera vez: NO crea el usuario y devuelve needs_setup con setup_token', async () => {
      mockVerifyIdToken({
        sub: 'google-sub-1',
        email: 'ana@gmail.com',
        email_verified: true,
        name: 'Ana García',
        picture: 'https://img/ana.png',
      });

      const res: any = await service.loginWithGoogle('credential-valido');
      expect(res.needs_setup).toBe(true);
      expect(typeof res.setup_token).toBe('string');
      expect(res.profile.email).toBe('ana@gmail.com');
      expect(res.profile.full_name).toBe('Ana García');
      expect(res.access_token).toBeUndefined();
      expect(repo.users.find((u) => u.email === 'ana@gmail.com')).toBeUndefined();
    });

    it('sin completar el setup no se puede entrar con contraseña', async () => {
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

      const res: any = await service.loginWithGoogle('credential-valido');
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

  describe('completeGoogleSetup (registro Google primera vez)', () => {
    const requestSetup = async (email: string, sub: string) => {
      mockVerifyIdToken({ sub, email, email_verified: true, name: 'Nuevo Usuario' });
      const res: any = await service.loginWithGoogle('credential-valido');
      expect(res.needs_setup).toBe(true);
      return res.setup_token as string;
    };

    it('crea la cuenta con contraseña bcrypt, teléfono y JWT', async () => {
      const token = await requestSetup('nuevo@gmail.com', 'g-new');

      const res: any = await service.completeGoogleSetup(token, 'Secret123', '+506 8888-7777');
      expect(res.access_token).toBe('signed-jwt');
      expect(res.user.email).toBe('nuevo@gmail.com');
      expect(res.user.full_name).toBe('Nuevo Usuario');

      const user = repo.users.find((u) => u.email === 'nuevo@gmail.com')!;
      expect(user.phone).toBe('+50688887777');
      expect(user.google_id).toBe('g-new');
      expect(user.email_verified).toBe(true);
      expect(user.role).toBe('farmer');
      expect(user.password_hash).not.toBeNull();
      expect(user.password_hash).not.toBe('Secret123');
      expect(await bcrypt.compare('Secret123', user.password_hash)).toBe(true);

      // Ahora sí puede entrar con la clave que eligió
      await expect(service.login('nuevo@gmail.com', 'Secret123')).resolves.toBeTruthy();
    });

    it('rechaza un setup_token inválido o expirado', async () => {
      await expect(
        service.completeGoogleSetup('token-falso-xyz', 'Secret123', '+584242987214'),
      ).rejects.toThrow(BadRequestException);
      expect(repo.users.filter((u) => u.email !== 'daniel@agriplatform.com')).toHaveLength(0);
    });

    it('valida longitud de contraseña y formato de teléfono', async () => {
      const token = await requestSetup('valida@gmail.com', 'g-val');
      await expect(service.completeGoogleSetup(token, '123', '+584242987214')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.completeGoogleSetup(token, 'Secret123', 'no-tel')).rejects.toThrow(
        BadRequestException,
      );
      // Sin código de país (número nacional a secas) no es E.164 válido
      await expect(service.completeGoogleSetup(token, 'Secret123', '4242987214')).rejects.toThrow(
        BadRequestException,
      );
      expect(repo.users.find((u) => u.email === 'valida@gmail.com')).toBeUndefined();
    });

    it('normaliza a E.164 sin espacios/guiones/paréntesis (+58 → +584242987214)', async () => {
      const token = await requestSetup('venezuela@gmail.com', 'g-ve');

      const res: any = await service.completeGoogleSetup(
        token,
        'Secret123',
        '+58 (424) 298-7214',
      );
      expect(res.access_token).toBe('signed-jwt');

      const user = repo.users.find((u) => u.email === 'venezuela@gmail.com')!;
      expect(user.phone).toBe('+584242987214');
    });

    it('no duplica la cuenta si otra pestaña ya la creó (conserva clave existente)', async () => {
      const token = await requestSetup('carrera@gmail.com', 'g-race');
      repo.users.push({
        id: randomUUID(),
        email: 'carrera@gmail.com',
        password_hash: await bcrypt.hash('OtraClave.1', 4),
        full_name: 'Carrera',
        role: 'farmer',
        google_id: 'g-race',
        phone: null,
        avatar: null,
        is_active: true,
        email_verified: true,
      });

      const res: any = await service.completeGoogleSetup(token, 'NuevaClave1', '+18095551234');
      expect(res.access_token).toBe('signed-jwt');

      const users = repo.users.filter((u) => u.email === 'carrera@gmail.com');
      expect(users).toHaveLength(1);
      expect(users[0].phone).toBe('+18095551234');
      expect(await bcrypt.compare('OtraClave.1', users[0].password_hash)).toBe(true);
      expect(await bcrypt.compare('NuevaClave1', users[0].password_hash)).toBe(false);
    });

    it('una cuenta existente por contraseña inicia sesión con Google sin pasar por setup', async () => {
      mockVerifyIdToken({
        sub: 'google-sub-daniel',
        email: 'daniel@agriplatform.com',
        email_verified: true,
        name: 'Daniel',
      });
      const res: any = await service.loginWithGoogle('credential-valido');
      expect(res.access_token).toBe('signed-jwt');
      expect(res.needs_setup).toBeUndefined();
      expect(repo.users.find((u) => u.email === 'daniel@agriplatform.com')!.phone).toBeNull();
    });
  });

  describe('deleteAccount', () => {
    const daniel = () => repo.users.find((u) => u.email === 'daniel@agriplatform.com')!;

    it('exige la contraseña correcta para cuentas con contraseña local', async () => {
      await expect(service.deleteAccount(daniel().id)).rejects.toThrow(BadRequestException);
      await expect(service.deleteAccount(daniel().id, 'clave-mala')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(repo.users.find((u) => u.id === daniel().id)).toBeTruthy();
    });

    it('elimina la cuenta, sus parcelas y sus métodos de pago', async () => {
      parcelsRepo.parcels.push(
        { id: 'p1', user_id: daniel().id },
        { id: 'p2', user_id: daniel().id },
        { id: 'p3', user_id: 'otro-usuario' },
      );
      paymentsRepo.methods.push(
        { id: 'pm1', user_id: daniel().id },
        { id: 'pm2', user_id: 'otro-usuario' },
      );

      const res: any = await service.deleteAccount(daniel().id, 'Daniel.123');
      expect(res.success).toBe(true);
      expect(repo.users.find((u) => u.id === daniel().id)).toBeUndefined();
      // Se eliminan sólo las parcelas y métodos de pago del usuario
      expect(parcelsRepo.parcels).toHaveLength(1);
      expect(parcelsRepo.parcels[0].id).toBe('p3');
      expect(paymentsRepo.methods).toHaveLength(1);
      expect(paymentsRepo.methods[0].id).toBe('pm2');

      // La sesión ya no sirve: el login con esa cuenta falla
      await expect(service.login('daniel@agriplatform.com', 'Daniel.123')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('cuenta solo Google (sin contraseña) se elimina con el token de sesión', async () => {
      repo.users.push({
        id: randomUUID(),
        email: 'google-only@gmail.com',
        password_hash: null,
        full_name: 'Solo Google',
        role: 'farmer',
        google_id: 'g-del',
        phone: '+584242987214',
        avatar: null,
        is_active: true,
        email_verified: true,
      });
      const user = repo.users.find((u) => u.email === 'google-only@gmail.com')!;

      const res: any = await service.deleteAccount(user.id);
      expect(res.success).toBe(true);
      expect(repo.users.find((u) => u.id === user.id)).toBeUndefined();
    });

    it('rechaza ids de usuario inexistentes', async () => {
      await expect(service.deleteAccount('no-existe')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('updatePlan (planes del registro)', () => {
    const daniel = () => repo.users.find((u) => u.email === 'daniel@agriplatform.com')!;

    it('guarda el plan elegido y el siguiente login lo devuelve', async () => {
      const res = await service.updatePlan(daniel().id, 'pro');
      expect(res.plan).toBe('pro');
      expect(daniel().plan).toBe('pro');
      const login: any = await service.login('daniel@agriplatform.com', 'Daniel.123');
      expect(login.user.plan).toBe('pro');
    });

    it('acepta los tres planes: free, pro y business', async () => {
      await service.updatePlan(daniel().id, 'business');
      expect(daniel().plan).toBe('business');
      await service.updatePlan(daniel().id, 'free');
      expect(daniel().plan).toBe('free');
    });

    it('rechaza planes inválidos y usuarios inexistentes', async () => {
      await expect(service.updatePlan(daniel().id, 'gold')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.updatePlan('no-existe', 'pro')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(daniel().plan || 'free').toBe('free');
    });

    it('usuarios nuevos empiezan en free y el profile expone el plan', async () => {
      const reg: any = await service.register('nuevo-plan@x.com', 'Secret123', 'Nuevo');
      expect(reg.user.plan).toBe('free');
      const profile = await service.validateUser(reg.user.id);
      expect(profile?.plan).toBe('free');
    });

    describe('PAYMENTS_MODE=live (solo free es editable manualmente)', () => {
      afterEach(() => {
        delete process.env.PAYMENTS_MODE;
      });

      it('rechaza subir a pro/business sin pago', async () => {
        process.env.PAYMENTS_MODE = 'live';
        await expect(service.updatePlan(daniel().id, 'pro')).rejects.toThrow(
          ForbiddenException,
        );
        await expect(service.updatePlan(daniel().id, 'business')).rejects.toThrow(
          ForbiddenException,
        );
        expect(daniel().plan || 'free').toBe('free');
      });

      it('permite volver a free (cancelación manual)', async () => {
        process.env.PAYMENTS_MODE = 'live';
        daniel().plan = 'pro';
        const res = await service.updatePlan(daniel().id, 'free');
        expect(res.plan).toBe('free');
        expect(daniel().plan).toBe('free');
      });
    });
  });

  describe('updateProfile (nombre y teléfono)', () => {
    const daniel = () => repo.users.find((u) => u.email === 'daniel@agriplatform.com')!;

    it('actualiza nombre y teléfono normalizando espacios/guiones', async () => {
      const res: any = await service.updateProfile(daniel().id, {
        full_name: '  Daniel Nuevo  ',
        phone: '+57 (300) 123-4567',
      });
      expect(res.full_name).toBe('Daniel Nuevo');
      expect(res.phone).toBe('+573001234567');
      expect(daniel().full_name).toBe('Daniel Nuevo');
      expect(daniel().phone).toBe('+573001234567');
      // el siguiente login y el perfil lo reflejan
      const login: any = await service.login('daniel@agriplatform.com', 'Daniel.123');
      expect(login.user.phone).toBe('+573001234567');
      const profile = await service.validateUser(daniel().id);
      expect(profile?.phone).toBe('+573001234567');
      expect(profile?.full_name).toBe('Daniel Nuevo');
    });

    it('teléfono vacío lo elimina (null)', async () => {
      await service.updateProfile(daniel().id, { phone: '+584121234567' });
      expect(daniel().phone).toBe('+584121234567');
      const res: any = await service.updateProfile(daniel().id, { phone: '' });
      expect(res.phone).toBeNull();
      expect(daniel().phone).toBeNull();
    });

    it('solo full_name no toca el teléfono', async () => {
      await service.updateProfile(daniel().id, { phone: '+573009998877' });
      const res: any = await service.updateProfile(daniel().id, { full_name: 'Otro Nombre' });
      expect(res.full_name).toBe('Otro Nombre');
      expect(res.phone).toBe('+573009998877');
    });

    it('rechaza ids de usuario inexistentes', async () => {
      await expect(service.updateProfile('no-existe', { full_name: 'X' })).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('seguridad: cuentas desactivadas y roles', () => {
    it('login rechaza cuentas desactivadas (is_active=false)', async () => {
      const daniel = repo.users.find((u) => u.email === 'daniel@agriplatform.com')!;
      daniel.is_active = false;
      await expect(service.login('daniel@agriplatform.com', 'Daniel.123')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('login con Google rechaza cuentas desactivadas', async () => {
      const daniel = repo.users.find((u) => u.email === 'daniel@agriplatform.com')!;
      daniel.is_active = false;
      mockVerifyIdToken({
        sub: 'google-sub-daniel',
        email: 'daniel@agriplatform.com',
        email_verified: true,
      });
      await expect(service.loginWithGoogle('credential-valido')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('register siempre crea rol farmer (no acepta rol del cliente)', async () => {
      // Aunque un caller interno pasara un rol elevado, el servicio lo ignora
      const res: any = await (service.register as any)(
        'atacante@test.com',
        'Secret123',
        'Atacante',
        'admin',
      );
      expect(res.user.role).toBe('farmer');
      const stored = repo.users.find((u) => u.email === 'atacante@test.com')!;
      expect(stored.role).toBe('farmer');
    });
  });

  describe('semilla de usuarios demo (solo desarrollo)', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env.NODE_ENV = originalEnv.NODE_ENV;
      delete process.env.SEED_DEMO_USERS;
    });

    it('en desarrollo siembra las cuentas demo si no existen', async () => {
      process.env.NODE_ENV = 'development';
      repo.users = [];
      await service.onModuleInit();
      const emails = repo.users.map((u) => u.email);
      expect(emails).toContain('admin@agricultural-platform.com');
      expect(emails).toContain('farmer@example.com');
      expect(emails).toContain('gov@example.com');
    });

    it('en desarrollo se puede desactivar la semilla con SEED_DEMO_USERS=false', async () => {
      process.env.NODE_ENV = 'development';
      process.env.SEED_DEMO_USERS = 'false';
      repo.users = [];
      await service.onModuleInit();
      expect(repo.users).toHaveLength(0);
    });

    it('en producción NO siembra y desactiva las cuentas demo existentes', async () => {
      process.env.NODE_ENV = 'production';
      repo.users.push({
        id: randomUUID(),
        email: 'admin@agricultural-platform.com',
        password_hash: await bcrypt.hash('admin123', 4),
        full_name: 'System Admin',
        role: 'admin',
        is_active: true,
      });
      await service.onModuleInit();
      const admin = repo.users.find((u) => u.email === 'admin@agricultural-platform.com')!;
      expect(admin.is_active).toBe(false);
      // No se crearon las otras cuentas demo
      expect(repo.users.find((u) => u.email === 'farmer@example.com')).toBeUndefined();
    });

    it('en producción una cuenta demo desactivada ya no puede entrar', async () => {
      process.env.NODE_ENV = 'production';
      repo.users = [];
      repo.users.push({
        id: randomUUID(),
        email: 'admin@agricultural-platform.com',
        password_hash: await bcrypt.hash('admin123', 4),
        full_name: 'System Admin',
        role: 'admin',
        is_active: true,
      });
      await service.onModuleInit();
      await expect(service.login('admin@agricultural-platform.com', 'admin123')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('exportUserData (portabilidad de datos)', () => {
    it('devuelve el export sin password_hash ni hash en el JSON', async () => {
      const user = repo.users[0];
      const out = await service.exportUserData(user.id);
      expect(out.format).toBe('agriplatform-datos-personales-v1');
      expect(out.exported_at).toBeDefined();
      expect(out.user.email).toBe(user.email);
      expect(out.user).not.toHaveProperty('password_hash');
      expect(JSON.stringify(out)).not.toContain('password_hash');
      expect(JSON.stringify(out)).not.toContain('Daniel.123');
    });

    it('incluye parcelas, tarjetas (sin PAN) y pagos del usuario', async () => {
      const user = repo.users[0];
      parcelsRepo.parcels.push({ id: 'p1', user_id: user.id, name: 'Lote A', area_ha: 2 });
      paymentsRepo.methods.push({ id: 'm1', user_id: user.id, brand: 'visa', last4: '4242' });
      paymentIntentsRepo.intents.push({ id: 'i1', user_id: user.id, plan: 'pro', amount_usd: 9 });
      const out = await service.exportUserData(user.id);
      expect(out.parcels).toHaveLength(1);
      expect(out.parcels[0].name).toBe('Lote A');
      expect(out.payment_methods).toHaveLength(1);
      expect(out.payment_methods[0]).toMatchObject({ brand: 'visa', last4: '4242' });
      expect(out.payment_intents).toHaveLength(1);
      expect(out.payment_intents[0].plan).toBe('pro');
    });

    it('no incluye datos de otros usuarios', async () => {
      const user = repo.users[0];
      parcelsRepo.parcels.push({ id: 'p1', user_id: user.id, name: 'Mia' });
      parcelsRepo.parcels.push({ id: 'p2', user_id: 'otro-id', name: 'Ajena' });
      const out = await service.exportUserData(user.id);
      expect(out.parcels.map((p: any) => p.name)).toEqual(['Mia']);
    });

    it('lanza Unauthorized si el usuario no existe', async () => {
      await expect(service.exportUserData('id-inexistente')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
