import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';

export interface UserPayload {
  sub: string;
  email: string;
  role: string;
}

export interface User {
  id: string;
  email: string;
  password_hash: string | null;
  full_name: string;
  role: string;
  google_id?: string | null;
  avatar?: string | null;
}

@Injectable()
export class AuthService {
  private users: Map<string, User> = new Map();
  private googleClient: OAuth2Client | null = null;

  constructor(private jwtService: JwtService) {
    this.seedDemoUsers();
  }

  private seedDemoUsers() {
    const demoUsers: User[] = [
      {
        id: '1',
        email: 'admin@agricultural-platform.com',
        password_hash: this.hashPassword('admin123'),
        full_name: 'System Admin',
        role: 'admin',
      },
      {
        id: '2',
        email: 'farmer@example.com',
        password_hash: this.hashPassword('farmer123'),
        full_name: 'Juan Perez',
        role: 'farmer',
      },
      {
        id: '3',
        email: 'gov@example.com',
        password_hash: this.hashPassword('gov123'),
        full_name: 'Ministerio de Agricultura',
        role: 'government',
      },
      {
        id: '4',
        email: 'daniel@agriplatform.com',
        password_hash: this.hashPassword('Daniel.123'),
        full_name: 'Daniel',
        role: 'farmer',
      },
    ];

    demoUsers.forEach((user) => this.users.set(user.email, user));
  }

  private hashPassword(password: string): string {
    return crypto.createHash('sha256').update(password).digest('hex');
  }

  async login(email: string, password: string) {
    const user = this.users.get(email);

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordHash = this.hashPassword(password);
    if (!user.password_hash || user.password_hash !== passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.buildAuthResponse(user);
  }

  async register(email: string, password: string, fullName: string, role: string = 'farmer') {
    if (this.users.has(email)) {
      throw new ConflictException('Email already registered');
    }

    const newUser: User = {
      id: (this.users.size + 1).toString(),
      email,
      password_hash: this.hashPassword(password),
      full_name: fullName,
      role,
    };

    this.users.set(email, newUser);

    return this.buildAuthResponse(newUser);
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

    let user = this.findByGoogleId(googleUser.sub) || this.users.get(googleUser.email);

    if (user) {
      user.google_id = googleUser.sub;
      if (!user.avatar && googleUser.picture) user.avatar = googleUser.picture;
    } else {
      const email = googleUser.email.toLowerCase();
      const newUser: User = {
        id: (this.users.size + 1).toString(),
        email,
        password_hash: null,
        full_name: googleUser.name || email.split('@')[0],
        role: 'farmer',
        google_id: googleUser.sub,
        avatar: googleUser.picture || null,
      };
      this.users.set(email, newUser);
      user = newUser;
    }

    return this.buildAuthResponse(user);
  }

  private findByGoogleId(googleId: string): User | undefined {
    for (const user of this.users.values()) {
      if (user.google_id === googleId) return user;
    }
    return undefined;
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
      },
    };
  }

  async validateUser(userId: string): Promise<any> {
    for (const user of this.users.values()) {
      if (user.id === userId) {
        return { id: user.id, email: user.email, role: user.role };
      }
    }
    return null;
  }
}
