import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;
  private connected = false;

  constructor(private config: ConfigService) {}

  async onModuleInit() {
    try {
      const host = this.config.get<string>('REDIS_HOST', 'localhost');
      if (!host || host === 'disabled' || host === 'none') {
        this.logger.warn('[Redis] Disabled via REDIS_HOST, skipping connection');
        return;
      }
      this.client = new Redis({
        host,
        port: this.config.get<number>('REDIS_PORT', 6379),
        password: this.config.get<string>('REDIS_PASSWORD'),
        maxRetriesPerRequest: 3,
        retryStrategy(times) {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
      });

      this.client.on('connect', () => {
        this.connected = true;
        this.logger.log('[Redis] Connected successfully');
      });

      this.client.on('error', (error) => {
        this.connected = false;
        this.logger.error('[Redis] Connection error', error);
      });

      this.client.on('close', () => {
        this.connected = false;
      });
    } catch (error) {
      this.logger.error('[Redis] Failed to initialize', error);
    }
  }

  async onModuleDestroy() {
    try {
      await this.client?.quit();
      this.logger.log('[Redis] Disconnected successfully');
    } catch (error) {
      this.logger.error('[Redis] Error during disconnect', error);
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  async get(key: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (!this.client) return;
    if (ttlSeconds) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client) return;
    await this.client.del(key);
  }

  async exists(key: string): Promise<boolean> {
    if (!this.client) return false;
    const result = await this.client.exists(key);
    return result === 1;
  }

  async incr(key: string): Promise<number> {
    if (!this.client) return 0;
    return this.client.incr(key);
  }

  async expire(key: string, seconds: number): Promise<void> {
    if (!this.client) return;
    await this.client.expire(key, seconds);
  }

  async hset(key: string, field: string, value: string): Promise<void> {
    if (!this.client) return;
    await this.client.hset(key, field, value);
  }

  async hget(key: string, field: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.hget(key, field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    if (!this.client) return {};
    return this.client.hgetall(key);
  }

  async lpush(key: string, value: string): Promise<void> {
    if (!this.client) return;
    await this.client.lpush(key, value);
  }

  async rpop(key: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.rpop(key);
  }

  async ttl(key: string): Promise<number> {
    if (!this.client) return -1;
    return this.client.ttl(key);
  }
}
