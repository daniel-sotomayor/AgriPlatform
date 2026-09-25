import { Injectable, Logger } from '@nestjs/common';
import { KafkaService } from '../kafka/kafka.service';
import { RedisService } from '../redis/redis.service';
import { IntentClassifier, ClassifiedIntent } from './intent-classifier';
import { v4 as uuidv4 } from 'uuid';

export interface OrchestratorRequest {
  query: string;
  user_id: string;
  context?: Record<string, any>;
}

export interface OrchestratorResponse {
  request_id: string;
  intent: ClassifiedIntent;
  status: 'processing' | 'completed' | 'error';
  result?: any;
  error?: string;
}

@Injectable()
export class OrchestratorService {
  private readonly logger = new Logger(OrchestratorService.name);

  constructor(
    private kafka: KafkaService,
    private redis: RedisService,
    private intentClassifier: IntentClassifier,
  ) {
    this.initializeConsumers();
  }

  private async initializeConsumers() {
    try {
      await this.kafka.consume('orchestrator.responses', 'api-gateway', async (payload) => {
        const message = JSON.parse(payload.message.value?.toString() || '{}');
        this.logger.log(`Response received for request: ${message.request_id}`);
        await this.redis.set(
          `response:${message.request_id}`,
          JSON.stringify(message),
          300,
        );
      });
    } catch (error) {
      this.logger.warn('Kafka consumer not ready, will retry on first request');
    }
  }

  async processRequest(request: OrchestratorRequest): Promise<OrchestratorResponse> {
    const requestId = uuidv4();

    this.logger.log(`Processing request ${requestId}: "${request.query}"`);

    const intent = this.intentClassifier.classify(request.query);

    this.logger.log(`Intent classified: ${intent.type} (confidence: ${intent.confidence})`);

    if (intent.confidence === 0) {
      return {
        request_id: requestId,
        intent,
        status: 'error',
        error: 'Could not classify the intent of your request. Please try rephrasing.',
      };
    }

    try {
      await this.kafka.produce('orchestrator.tasks', {
        request_id: requestId,
        intent: intent.type,
        agents: intent.agents,
        parameters: intent.parameters,
        user_id: request.user_id,
        context: request.context,
        timestamp: new Date().toISOString(),
      });

      await this.redis.set(
        `request:${requestId}`,
        JSON.stringify({
          ...request,
          intent,
          status: 'processing',
          created_at: new Date().toISOString(),
        }),
        300,
      );

      return {
        request_id: requestId,
        intent,
        status: 'processing',
      };
    } catch (error) {
      this.logger.error(`Failed to process request ${requestId}`, error);
      return {
        request_id: requestId,
        intent,
        status: 'error',
        error: 'Failed to process request. Please try again.',
      };
    }
  }

  async getRequestStatus(requestId: string): Promise<OrchestratorResponse | null> {
    const cached = await this.redis.get(`response:${requestId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const request = await this.redis.get(`request:${requestId}`);
    if (request) {
      const parsed = JSON.parse(request);
      return {
        request_id: requestId,
        intent: parsed.intent,
        status: parsed.status,
      };
    }

    return null;
  }

  async getAgentStatus(): Promise<Record<string, any>> {
    return {
      'ORCH-001': { status: 'active', type: 'orchestrator' },
      'DINT-001': { status: 'standby', type: 'data_integration' },
      'DINT-002': { status: 'standby', type: 'data_integration' },
      'DINT-003': { status: 'standby', type: 'data_integration' },
      'DINT-004': { status: 'standby', type: 'data_integration' },
      'DINT-005': { status: 'standby', type: 'data_integration' },
      'SCIP-001': { status: 'standby', type: 'scientific' },
      'SCIP-002': { status: 'standby', type: 'scientific' },
      'SCIP-003': { status: 'standby', type: 'scientific' },
      'SCIP-004': { status: 'standby', type: 'scientific' },
      'SCIP-005': { status: 'standby', type: 'scientific' },
      'BUSL-001': { status: 'standby', type: 'business' },
      'BUSL-002': { status: 'standby', type: 'business' },
      'BUSL-003': { status: 'standby', type: 'business' },
      'INFR-001': { status: 'standby', type: 'infrastructure' },
      'INFR-002': { status: 'standby', type: 'infrastructure' },
      'INFR-003': { status: 'standby', type: 'infrastructure' },
    };
  }
}
