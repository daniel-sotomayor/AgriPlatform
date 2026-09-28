import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { ParcelsModule } from './parcels/parcels.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';
import { PaymentMethodsModule } from './payments/payments.module';
import { KafkaModule } from './kafka/kafka.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    KafkaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    ParcelsModule,
    OrchestratorModule,
    PaymentMethodsModule,
  ],
})
export class AppModule {}
