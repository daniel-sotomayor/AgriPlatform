import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { validate } from 'class-validator';
import { RegisterDto, ChangePasswordDto, GoogleSetupCompleteDto } from './auth.controller';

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

async function errorsOf<T extends object>(dto: T): Promise<string[]> {
  return (await validate(dto)).map((e) => String(e.constraints ? Object.values(e.constraints)[0] : e.property));
}

function registerWith(password: string): RegisterDto {
  const dto = new RegisterDto();
  dto.email = 'qa@test.com';
  dto.full_name = 'QA';
  dto.password = password;
  return dto;
}

describe('Política de contraseña (DTOs de auth)', () => {
  it('RegisterDto acepta 8+ caracteres con letra y número', async () => {
    await expect(errorsOf(registerWith('Secret123'))).resolves.toEqual([]);
    await expect(errorsOf(registerWith('Plan.12345'))).resolves.toEqual([]);
  });

  it('RegisterDto rechaza la política débil anterior (6-7, solo dígitos, sin número)', async () => {
    const debiles = ['abcdefg', '12345678', 'abcdefgh', 'Secret1'];
    for (const p of debiles) {
      const errs = await errorsOf(registerWith(p));
      expect(errs.length).toBeGreaterThan(0);
      expect(errs[0]).toMatch(/mínimo 8 caracteres con letra y número/i);
    }
  });

  it('ChangePasswordDto rechaza una contraseña nueva débil', async () => {
    const dto = new ChangePasswordDto();
    dto.current_password = 'Actual123';
    dto.new_password = '12345678';
    expect((await errorsOf(dto)).length).toBeGreaterThan(0);
    dto.new_password = 'NuevaClave1';
    await expect(errorsOf(dto)).resolves.toEqual([]);
  });

  it('GoogleSetupCompleteDto rechaza una contraseña débil del alta con Google', async () => {
    const dto = new GoogleSetupCompleteDto();
    dto.setup_token = 'x'.repeat(40);
    dto.phone = '+584242987214';
    dto.password = 'corta1';
    expect((await errorsOf(dto)).length).toBeGreaterThan(0);
    dto.password = 'Google123';
    await expect(errorsOf(dto)).resolves.toEqual([]);
  });
});

describe('Registro público: nunca acepta el campo role', () => {
  // Misma configuración que services/api-gateway/src/main.ts
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const meta = { type: 'body' as const, metatype: RegisterDto };

  it('POST /auth/register con role=admin → 400 (forbidNonWhitelisted)', async () => {
    await expect(
      pipe.transform(
        { email: 'x@test.com', password: 'Secret123', full_name: 'X', role: 'admin' },
        meta,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('POST /auth/register válido sin role pasa la validación', async () => {
    const res = await pipe.transform(
      { email: 'x@test.com', password: 'Secret123', full_name: 'X' },
      meta,
    );
    expect(res.role).toBeUndefined();
    expect(res.password).toBe('Secret123');
  });
});
