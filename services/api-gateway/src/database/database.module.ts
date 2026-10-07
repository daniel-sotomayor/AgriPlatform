import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { EnsureIndexesService } from './ensure-indexes.service';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL')?.trim();
        if (!url || url === 'disabled') {
          throw new Error(
            'DATABASE_URL no está configurada. Levanta PostgreSQL (docker compose up -d) y define DATABASE_URL en .env',
          );
        }
        const isLocal = /localhost|127\.0\.0\.1/.test(url);
        // synchronize crea/altera tablas automáticamente: cómodo en desarrollo,
        // peligroso en producción (puede destruir datos). En prod solo se
        // activa de forma explícita con DB_SYNCHRONIZE=true (p. ej. primer
        // arranque de una base vacía en Render); lo normal es false.
        const synchronize =
          config.get<string>('NODE_ENV') !== 'production' ||
          config.get<string>('DB_SYNCHRONIZE') === 'true';
        // Visible en el log de arranque: permite verificar en producción que
        // el esquema NO se auto-modifica (synchronize=false).
        console.log(
          `[DB] synchronize=${synchronize} (NODE_ENV=${config.get<string>('NODE_ENV') || 'undefined'})`,
        );
        return {
          type: 'postgres' as const,
          url,
          autoLoadEntities: true,
          synchronize,
          ssl: isLocal ? undefined : { rejectUnauthorized: false },
          retryAttempts: 15,
          retryDelay: 3000,
          logging: config.get('DB_LOGGING') === 'true' ? (['error', 'warn'] as const) : false,
        };
      },
    }),
  ],
  // Al arrancar aplica los índices de listados con CREATE INDEX IF NOT EXISTS:
  // en producción (synchronize=false) es la única vía para mantenerlos.
  providers: [EnsureIndexesService],
})
export class DatabaseModule {}
