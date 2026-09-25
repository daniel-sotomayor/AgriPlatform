import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { ParcelsModule } from './parcels/parcels.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';
import { KafkaModule } from './kafka/kafka.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    KafkaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    ParcelsModule,
    OrchestratorModule,
  ],
})
export class AppModule {}
