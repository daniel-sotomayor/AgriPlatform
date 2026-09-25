import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  HealthCheckResult,
  HealthIndicatorResult,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { KafkaService } from '../kafka/kafka.service';
import { RedisService } from '../redis/redis.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private kafka: KafkaService,
    private redis: RedisService,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Check API Gateway health' })
  async check(): Promise<HealthCheckResult> {
    try {
      return await this.health.check([
        () => this.checkKafka(),
        () => this.checkRedis(),
      ]);
    } catch {
      // Siempre HTTP 200: la app funciona aunque Kafka/Redis estén caídos
      return {
        status: 'error',
        info: {
          kafka: { status: this.kafka.isConnected() ? 'up' : 'down' },
          redis: { status: this.redis.isConnected() ? 'up' : 'down' },
        },
        error: {},
        details: {},
      } as HealthCheckResult;
    }
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness check for Kubernetes' })
  async readiness(): Promise<{ status: string }> {
    const kafkaOk = this.kafka.isConnected();
    const redisOk = this.redis.isConnected();

    if (!kafkaOk || !redisOk) {
      return { status: 'not_ready' };
    }
    return { status: 'ready' };
  }

  private async checkKafka(): Promise<HealthIndicatorResult> {
    const connected = this.kafka.isConnected();
    return {
      kafka: {
        status: connected ? 'up' : 'down',
      },
    };
  }

  private async checkRedis(): Promise<HealthIndicatorResult> {
    const connected = this.redis.isConnected();
    return {
      redis: {
        status: connected ? 'up' : 'down',
      },
    };
  }
}
