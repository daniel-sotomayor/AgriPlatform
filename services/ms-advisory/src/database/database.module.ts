import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { EnsureSchemaService } from './ensure-schema.service';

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
        // synchronize solo fuera de producción (mismo criterio que api-gateway):
        // en prod requiere DB_SYNCHRONIZE=true explícito.
        const synchronize =
          config.get<string>('NODE_ENV') !== 'production' ||
          config.get<string>('DB_SYNCHRONIZE') === 'true';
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
  // DDL idempotente (ADD COLUMN IF NOT EXISTS) al arrancar: en prod
  // (synchronize=false) es la única vía de mantener el esquema al día.
  providers: [EnsureSchemaService],
})
export class DatabaseModule {}
