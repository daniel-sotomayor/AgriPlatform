import {
  Injectable,
  OnModuleInit,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { User } from '../database/user.entity';
import { Parcel } from '../database/parcel.entity';
import { PaymentMethod } from '../payments/payment-method.entity';
import { PaymentIntent } from '../payments/payment-intent.entity';
import { EmailService } from '../email/email.service';

export interface UserPayload {
  sub: string;
  email: string;
  role: string;
}

export type { User };

// Vigencia de los tokens de correo (en milisegundos).
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 h
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 h

@Injectable()
export class AuthService implements OnModuleInit {
  private googleClient: OAuth2Client | null = null;
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private jwtService: JwtService,
    private emailService: EmailService,
    @InjectRepository(User) private usersRepo: Repository<User>,
    @InjectRepository(Parcel) private parcelsRepo: Repository<Parcel>,
    @InjectRepository(PaymentMethod) private paymentMethodsRepo: Repository<PaymentMethod>,
    @InjectRepository(PaymentIntent) private paymentIntentsRepo: Repository<PaymentIntent>,
  ) {}

  async onModuleInit() {
    const isProduction = process.env.NODE_ENV === 'production';
    if (isProduction) {
      await this.disableDemoAccountsInProduction();
      return;
    }
    // Las cuentas demo solo se siembran en desarrollo. Para desactivarlas en
    // local: SEED_DEMO_USERS=false en el .env del gateway.
    if ((process.env.SEED_DEMO_USERS || 'true').toLowerCase() !== 'false') {
      await this.seedDemoUsers();
    }
  }

  // Correos demo cuyas contraseñas son públicas (están en el repositorio).
  private static readonly DEMO_EMAILS = [
    'admin@agricultural-platform.com',
    'farmer@example.com',
    'gov@example.com',
    'daniel@agriplatform.com',
  ];

  /**
   * En producción JAMÁS se siembran usuarios demo. Además, desactiva las
   * cuentas demo que ya pudieran existir en la base de datos (creadas por
   * despliegues anteriores): sus contraseñas son públicas y cualquiera
   * podría entrar con ellas. Se desactivan (is_active=false), no se borran,
   * para no destruir datos; un admin puede rehabilitarlas cambiándoles la
   * contraseña primero.
   */
  /**
   * IMPORTANTE: usa findOne con `select` limitado (id, email, is_active) para
   * evitar una condición de carrera al arrancar. NestJS ejecuta todos los
   * onModuleInit en paralelo; si aquí se seleccionara la entidad User completa y
   * las columnas nuevas (verification_token, reset_token, etc.) aún no existieran
   * porque EnsureIndexesService no terminó su ALTER TABLE, la app crashearía.
   * Con select limitado la consulta solo referencia columnas originales. El
   * try/catch garantiza que un fallo aquí nunca impida el arranque.
   */
  private async disableDemoAccountsInProduction() {
    for (const email of AuthService.DEMO_EMAILS) {
      try {
        const user = await this.usersRepo.findOne({
          where: { email },
          select: { id: true, email: true, is_active: true },
        });
        if (user && user.is_active) {
          user.is_active = false;
          await this.usersRepo.save(user);
          console.warn(
            `[AUTH] Cuenta demo desactivada en producción: ${email} ` +
              '(su contraseña es pública; cámbiala antes de reactivarla)',
          );
        }
      } catch (error) {
        console.warn(
          `[AUTH] No se pudo revisar/desactivar cuenta demo ${email}: ` +
            `${(error as Error).message} (se reintentará en el próximo arranque)`,
        );
      }
    }
  }

  private async seedDemoUsers() {
    const demoUsers = [
      { email: 'admin@agricultural-platform.com', password: 'admin123', full_name: 'System Admin', role: 'admin' },
      { email: 'farmer@example.com', password: 'farmer123', full_name: 'Juan Perez', role: 'farmer' },
      { email: 'gov@example.com', password: 'gov123', full_name: 'Ministerio de Agricultura', role: 'government' },
      { email: 'daniel@agriplatform.com', password: 'Daniel.123', full_name: 'Daniel', role: 'farmer' },
    ];

    for (const demo of demoUsers) {
      const exists = await this.usersRepo.findOne({ where: { email: demo.email } });
      if (!exists) {
        await this.usersRepo.save(
          this.usersRepo.create({
            email: demo.email,
            password_hash: await bcrypt.hash(demo.password, 10),
            full_name: demo.full_name,
            role: demo.role,
            google_id: null,
            avatar: null,
            is_active: true,
            email_verified: true,
          }),
        );
      }
    }
  }

  async login(email: string, password: string) {
    const user = await this.usersRepo.findOne({ where: { email } });

    if (!user || !user.password_hash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Mismo mensaje genérico que credenciales inválidas: no revelar que la
    // cuenta existe pero está desactivada.
    if (user.is_active === false) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.buildAuthResponse(user);
  }

  // El rol NUNCA viene del cliente: todo registro público es 'farmer'.
  // Los roles elevados (admin, government) se asignan solo por base de datos.
  async register(email: string, password: string, fullName: string, phone?: string) {
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    // Mismo formato que el flujo Google: dígitos y '+' sin espacios/guiones.
    const normalizedPhone = phone?.replace(/[\s\-()]/g, '') || null;

    const verificationToken = this.newToken();
    const newUser = this.usersRepo.create({
      email,
      password_hash: await bcrypt.hash(password, 10),
      full_name: fullName,
      phone: normalizedPhone,
      role: 'farmer',
      google_id: null,
      avatar: null,
      is_active: true,
      email_verified: false,
      verification_token: verificationToken,
      verification_expires_at: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS),
    });
    await this.usersRepo.save(newUser);

    // Fire-and-forget: un fallo de SMTP no debe impedir el registro.
    // (El usuario queda operativo con un banner "verifica tu correo".)
    void this.emailService.sendVerificationEmail(newUser.email, newUser.full_name, verificationToken);

    return this.buildAuthResponse(newUser);
  }

  /** Verifica el correo con el token recibido por email (flujo público). */
  async verifyEmail(token: string) {
    if (!token || token.length < 16) {
      throw new BadRequestException('Token de verificación inválido');
    }
    const user = await this.usersRepo.findOne({ where: { verification_token: token } });
    if (!user) {
      throw new BadRequestException('El enlace de verificación no es válido o ya fue usado');
    }
    if (
      !user.verification_expires_at ||
      user.verification_expires_at.getTime() < Date.now()
    ) {
      throw new BadRequestException('El enlace de verificación ha expirado. Solicita uno nuevo.');
    }

    user.email_verified = true;
    user.verification_token = null;
    user.verification_expires_at = null;
    await this.usersRepo.save(user);

    void this.emailService.sendWelcomeEmail(user.email, user.full_name);

    return {
      success: true,
      message: 'Correo verificado correctamente',
      email: user.email,
    };
  }

  /** Regenera y reenvía el correo de verificación (throttle 1/min en controller). */
  async resendVerification(email: string) {
    const user = await this.usersRepo.findOne({ where: { email } });
    // Respuesta genérica: no revelar si el correo está registrado.
    if (!user) {
      return {
        success: true,
        message: 'Si el correo está registrado, le enviamos un enlace de verificación',
      };
    }
    if (user.email_verified) {
      return { success: true, message: 'Este correo ya está verificado' };
    }

    const token = this.newToken();
    user.verification_token = token;
    user.verification_expires_at = new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);
    await this.usersRepo.save(user);
    void this.emailService.sendVerificationEmail(user.email, user.full_name, token);

    return {
      success: true,
      message: 'Si el correo está registrado, le enviamos un enlace de verificación',
    };
  }

  /** Inicia el restablecimiento de contraseña. Siempre responde 200 genérico. */
  async forgotPassword(email: string) {
    const user = await this.usersRepo.findOne({ where: { email } });
    if (user && user.is_active !== false) {
      const token = this.newToken();
      user.reset_token = token;
      user.reset_expires_at = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await this.usersRepo.save(user);
      void this.emailService.sendPasswordResetEmail(user.email, user.full_name, token);
    }
    return {
      success: true,
      message: 'Si el correo está registrado, le enviamos un enlace para restablecer la contraseña',
    };
  }

  /** Aplica la nueva contraseña usando el token del correo de reset. */
  async resetPassword(token: string, newPassword: string) {
    if (!token || token.length < 16) {
      throw new BadRequestException('Token de restablecimiento inválido');
    }
    const user = await this.usersRepo.findOne({ where: { reset_token: token } });
    if (!user) {
      throw new BadRequestException(
        'El enlace de restablecimiento no es válido o ya fue usado',
      );
    }
    if (!user.reset_expires_at || user.reset_expires_at.getTime() < Date.now()) {
      throw new BadRequestException(
        'El enlace de restablecimiento ha expirado. Solicita uno nuevo.',
      );
    }

    user.password_hash = await bcrypt.hash(newPassword, 10);
    user.reset_token = null;
    user.reset_expires_at = null;
    await this.usersRepo.save(user);

    this.logger.log(`Contraseña restablecida para ${user.email}`);
    return { success: true, message: 'Contraseña actualizada correctamente' };
  }

  private newToken(): string {
    return randomBytes(32).toString('hex');
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    if (!user.password_hash) {
      throw new BadRequestException(
        'Esta cuenta usa Google sin contraseña local. Inicia sesión con Google.',
      );
    }

    const ok = await bcrypt.compare(currentPassword, user.password_hash);
    if (!ok) {
      throw new UnauthorizedException('La contraseña actual es incorrecta');
    }

    user.password_hash = await bcrypt.hash(newPassword, 10);
    await this.usersRepo.save(user);

    return { success: true, message: 'Contraseña actualizada' };
  }

  async deleteAccount(userId: string, password?: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    // Cuentas con contraseña local: exige la contraseña actual para eliminar.
    // Cuentas creadas solo con Google (sin contraseña): se eliminan con el
    // token de sesión válido (la interfaz pide además escribir ELIMINAR).
    if (user.password_hash) {
      if (!password) {
        throw new BadRequestException('Se requiere la contraseña para eliminar la cuenta');
      }
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) {
        throw new UnauthorizedException('La contraseña es incorrecta');
      }
    }

    await this.parcelsRepo.delete({ user_id: userId });
    await this.paymentMethodsRepo.delete({ user_id: userId });
    await this.usersRepo.delete({ id: userId });

    return { success: true, message: 'Cuenta eliminada' };
  }

  async loginWithGoogle(credential: string) {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      throw new BadRequestException(
        'Google login no está configurado en el servidor (falta GOOGLE_CLIENT_ID)',
      );
    }

    let googleUser: {
      sub: string;
      email: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    try {
      if (!this.googleClient) this.googleClient = new OAuth2Client();
      const ticket = await this.googleClient.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.sub || !payload.email) {
        throw new Error('payload incompleto');
      }
      googleUser = {
        sub: payload.sub,
        email: payload.email,
        email_verified: payload.email_verified,
        name: payload.name,
        picture: payload.picture,
      };
    } catch {
      throw new UnauthorizedException('Token de Google inválido o expirado');
    }

    if (googleUser.email_verified === false) {
      throw new UnauthorizedException('El correo de Google no está verificado');
    }

    const user = await this.usersRepo.findOne({
      where: [{ google_id: googleUser.sub }, { email: googleUser.email.toLowerCase() }],
    });

    if (user) {
      let dirty = false;
      if (user.google_id !== googleUser.sub) {
        user.google_id = googleUser.sub;
        dirty = true;
      }
      if (!user.avatar && googleUser.picture) {
        user.avatar = googleUser.picture;
        dirty = true;
      }
      if (dirty) await this.usersRepo.save(user);
      if (user.is_active === false) {
        throw new UnauthorizedException('Esta cuenta está desactivada');
      }
      return this.buildAuthResponse(user);
    }

    // Primera vez: aún no se crea la cuenta. Se devuelve un token de configuración
    // de corta vida para que el cliente recoja contraseña y teléfono y complete
    // el registro con POST /auth/google/complete.
    const setupToken = this.jwtService.sign(
      {
        purpose: 'google-setup',
        email: googleUser.email.toLowerCase(),
        sub: googleUser.sub,
        name: googleUser.name || null,
        picture: googleUser.picture || null,
      },
      { expiresIn: '15m' },
    );

    return {
      needs_setup: true,
      setup_token: setupToken,
      profile: {
        email: googleUser.email.toLowerCase(),
        full_name: googleUser.name || googleUser.email.split('@')[0],
        avatar: googleUser.picture || null,
      },
    };
  }

  async completeGoogleSetup(setupToken: string, password: string, phone: string) {
    if (!password || password.length < 6) {
      throw new BadRequestException('La contraseña debe tener al menos 6 caracteres');
    }
    // Normaliza a E.164: quita espacios/guiones/paréntesis y exige código de
    // país, p. ej. +584242987214 → así se guarda en la BD para poder enviar
    // códigos de verificación por SMS/WhatsApp después.
    const normalizedPhone = phone.replace(/[\s\-()]/g, '');
    if (!/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
      throw new BadRequestException(
        'El teléfono debe incluir el código de país, p. ej. +584242987214 (7 a 15 dígitos en total)',
      );
    }

    let payload: {
      purpose?: string;
      email?: string;
      sub?: string;
      name?: string | null;
      picture?: string | null;
    };
    try {
      payload = this.jwtService.verify(setupToken);
    } catch {
      throw new BadRequestException('Token de configuración inválido o expirado');
    }
    if (
      payload.purpose !== 'google-setup' ||
      !payload.email ||
      !payload.sub ||
      typeof payload.sub !== 'string'
    ) {
      throw new BadRequestException('Token de configuración inválido o expirado');
    }

    const email = payload.email.toLowerCase();
    let user = await this.usersRepo.findOne({
      where: [{ google_id: payload.sub }, { email }],
    });

    if (user) {
      // Cuenta ya existente (carrera entre pestañas): solo se completa lo que falte.
      let dirty = false;
      if (!user.password_hash) {
        user.password_hash = await bcrypt.hash(password, 10);
        dirty = true;
      }
      if (!user.phone) {
        user.phone = normalizedPhone;
        dirty = true;
      }
      if (user.google_id !== payload.sub) {
        user.google_id = payload.sub;
        dirty = true;
      }
      if (!user.avatar && payload.picture) {
        user.avatar = payload.picture;
        dirty = true;
      }
      if (dirty) await this.usersRepo.save(user);
      return this.buildAuthResponse(user);
    }

    user = this.usersRepo.create({
      email,
      password_hash: await bcrypt.hash(password, 10),
      full_name: payload.name || email.split('@')[0],
      role: 'farmer',
      google_id: payload.sub,
      phone: normalizedPhone,
      avatar: payload.picture || null,
      is_active: true,
      email_verified: true,
    });
    await this.usersRepo.save(user);

    return this.buildAuthResponse(user);
  }

  private buildAuthResponse(user: User) {
    const payload: UserPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        phone: user.phone,
        plan: user.plan || 'free',
        plan_expires_at: user.plan_expires_at ?? null,
        has_password: Boolean(user.password_hash),
        email_verified: Boolean(user.email_verified),
      },
    };
  }

  static readonly VALID_PLANS = ['free', 'pro', 'business'];

  async updatePlan(userId: string, plan: string) {
    if (!AuthService.VALID_PLANS.includes(plan)) {
      throw new BadRequestException(
        `Plan inválido: use uno de ${AuthService.VALID_PLANS.join(', ')}`,
      );
    }
    // En modo live el plan solo lo otorga el flujo de pago (activatePlan);
    // manualmente solo se permite volver a free (cancelación sin reembolso).
    // En demo/test se mantiene el cambio libre (e2e y demos dependen de él).
    const live =
      (process.env.PAYMENTS_MODE || 'demo').trim().toLowerCase() === 'live';
    if (live && plan !== 'free') {
      throw new ForbiddenException(
        'El plan se activa únicamente mediante el pago correspondiente',
      );
    }
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    user.plan = plan;
    // Cambio manual/demo de plan: sin fecha de vencimiento asociada
    user.plan_expires_at = null;
    await this.usersRepo.save(user);
    return { id: user.id, plan: user.plan };
  }

  async updateProfile(
    userId: string,
    data: { full_name?: string; phone?: string },
  ) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    if (data.full_name !== undefined) user.full_name = data.full_name.trim();
    if (data.phone !== undefined) {
      const digits = data.phone.replace(/[\s\-()]/g, '');
      user.phone = digits === '' ? null : digits;
    }
    await this.usersRepo.save(user);
    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      phone: user.phone,
      plan: user.plan || 'free',
      plan_expires_at: user.plan_expires_at ?? null,
      has_password: Boolean(user.password_hash),
    };
  }


  async exportUserData(userId: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    const parcels = await this.parcelsRepo.find({ where: { user_id: userId } });
    const paymentMethods = await this.paymentMethodsRepo.find({ where: { user_id: userId } });
    const paymentIntents = await this.paymentIntentsRepo.find({ where: { user_id: userId } });
    return {
      format: 'agriplatform-datos-personales-v1',
      exported_at: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        phone: user.phone,
        plan: user.plan || 'free',
        plan_expires_at: user.plan_expires_at ?? null,
        avatar: user.avatar ?? null,
        google_id: user.google_id ?? null,
        is_active: user.is_active,
        email_verified: user.email_verified,
        created_at: user.created_at ?? null,
        updated_at: user.updated_at ?? null,
      },
      parcels,
      payment_methods: paymentMethods.map((m) => ({
        id: m.id,
        brand: m.brand,
        last4: m.last4,
        exp_month: m.exp_month,
        exp_year: m.exp_year,
        holder: m.holder,
        is_default: m.is_default,
        created_at: m.created_at,
      })),
      payment_intents: paymentIntents,
    };
  }

  async validateUser(userId: string): Promise<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    phone: string | null;
    plan?: string;
    plan_expires_at?: Date | null;
    has_password?: boolean;
    email_verified?: boolean;
  } | null> {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) return null;
    // Suscripción vencida → vuelve a free automáticamente (lazy downgrade)
    if (
      user.plan &&
      user.plan !== 'free' &&
      user.plan_expires_at &&
      user.plan_expires_at.getTime() < Date.now()
    ) {
      user.plan = 'free';
      user.plan_expires_at = null;
      await this.usersRepo.save(user);
    }
    return {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      phone: user.phone,
      plan: user.plan || 'free',
      plan_expires_at: user.plan_expires_at ?? null,
      has_password: Boolean(user.password_hash),
      email_verified: Boolean(user.email_verified),
    };
  }
}
