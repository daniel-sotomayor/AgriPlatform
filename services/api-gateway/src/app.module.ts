import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { ParcelsModule } from './parcels/parcels.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';
import { PaymentMethodsModule } from './payments/payments.module';
import { TestimonialsModule } from './testimonials/testimonials.module';
import { LayersModule } from './layers/layers.module';
import { KafkaModule } from './kafka/kafka.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Rate limiting global: 300 req/min por IP. Los endpoints sensibles
    // (login, registro, Google) tienen límites más estrictos con @Throttle.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    DatabaseModule,
    KafkaModule,
    RedisModule,
    HealthModule,
    AuthModule,
    ParcelsModule,
    OrchestratorModule,
    PaymentMethodsModule,
    TestimonialsModule,
    LayersModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
