import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, Consumer, EachMessagePayload } from 'kafkajs';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaService.name);
  private kafka: Kafka;
  private producer: Producer;
  private consumers: Map<string, Consumer> = new Map();
  private connected = false;

  constructor(private config: ConfigService) {}

  async onModuleInit() {
    try {
      const brokers = this.config.get<string>('KAFKA_BROKERS', 'localhost:9092');
      if (!brokers || brokers === 'disabled' || brokers === 'none') {
        this.logger.warn('[Kafka] Disabled via KAFKA_BROKERS, skipping connection');
        return;
      }
      this.kafka = new Kafka({
        clientId: 'api-gateway',
        brokers: brokers.split(','),
        retry: {
          initialRetryTime: 100,
          retries: 8,
        },
      });

      this.producer = this.kafka.producer({
        maxInFlightRequests: 5,
        idempotent: true,
        transactionalId: 'api-gateway-transactional',
      });

      await this.producer.connect();
      this.connected = true;
      this.logger.log('[Kafka] Producer connected successfully');
    } catch (error) {
      this.logger.error('[Kafka] Failed to connect producer', error);
      this.connected = false;
    }
  }

  async onModuleDestroy() {
    try {
      await this.producer?.disconnect();
      for (const [topic, consumer] of this.consumers) {
        await consumer.disconnect();
      }
      this.logger.log('[Kafka] Disconnected successfully');
    } catch (error) {
      this.logger.error('[Kafka] Error during disconnect', error);
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  async produce(topic: string, message: any, key?: string): Promise<void> {
    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key: key || message.event_id || Date.now().toString(),
            value: JSON.stringify(message),
            headers: {
              'content-type': 'application/json',
              'source-agent': 'ORCH-001',
              'correlation-id': message.correlation_id || Date.now().toString(),
            },
          },
        ],
      });
      this.logger.debug(`[Kafka] Message sent to ${topic}`);
    } catch (error) {
      this.logger.error(`[Kafka] Failed to send message to ${topic}`, error);
      throw error;
    }
  }

  async consume(
    topic: string,
    groupId: string,
    handler: (payload: EachMessagePayload) => Promise<void>,
  ): Promise<void> {
    try {
      const consumer = this.kafka.consumer({ groupId });
      await consumer.connect();
      await consumer.subscribe({ topic, fromBeginning: false });

      await consumer.run({
        eachMessage: async (payload) => {
          await handler(payload);
        },
      });

      this.consumers.set(`${topic}-${groupId}`, consumer);
      this.logger.log(`[Kafka] Consumer subscribed to ${topic} (group: ${groupId})`);
    } catch (error) {
      this.logger.error(`[Kafka] Failed to consume from ${topic}`, error);
      throw error;
    }
  }
}
