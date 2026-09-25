import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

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
        return {
          type: 'postgres' as const,
          url,
          autoLoadEntities: true,
          synchronize: true,
          ssl: isLocal ? undefined : { rejectUnauthorized: false },
          retryAttempts: 15,
          retryDelay: 3000,
          logging: config.get('DB_LOGGING') === 'true' ? (['error', 'warn'] as const) : false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
