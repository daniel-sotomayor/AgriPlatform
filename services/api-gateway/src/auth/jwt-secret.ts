import { ConfigService } from '@nestjs/config';

// Secreto JWT: obligatorio en producción (sin él el servicio no arranca).
// En desarrollo se permite un valor por defecto claramente inseguro para no
// romper el arranque local, con aviso en consola.
export function resolveJwtSecret(configService: ConfigService): string {
  const secret = configService.get<string>('JWT_SECRET');
  if (secret && secret.trim()) return secret;
  if (configService.get<string>('NODE_ENV') === 'production') {
    throw new Error(
      'JWT_SECRET no está configurado. En producción es obligatorio ' +
        '(Render lo genera con generateValue en render.yaml).',
    );
  }
  console.warn(
    '[AUTH] JWT_SECRET no definido: usando secreto de desarrollo. NO usar en producción.',
  );
  return 'dev-only-insecure-jwt-secret';
}
