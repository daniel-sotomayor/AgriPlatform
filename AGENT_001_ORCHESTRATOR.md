# AGENT-001: Master Orchestrator Agent

## Especificaciones del Agente

**ID:** AGENT-001
**Nombre:** Master Orchestrator Agent
**Capa:** Orchestration
**Runtime:** NestJS (Node.js)
**Autonomía:** Supervised
**Puerto:** 3000

## Responsabilidades Principales

1. **Clasificación de Intenciones:** Analiza las solicitudes entrantes y determina qué agentes deben procesarlas
2. **Descomposición de Tareas:** Divide consultas complejas en subtareas paralelas
3. **Enrutamiento Inteligente:** Dirige tareas a los agentes apropiados vía Kafka o REST
4. **Agregación de Respuestas:** Combina respuestas parciales en salidas coherentes
5. **Gestión de Estado:** Mantiene contexto de sesión y estado de solicitudes
6. **Resiliencia:** Implementa circuit breakers y estrategias de fallback

## Arquitectura Técnica

### Módulos Principales
```
src/
├── intent-classifier/     # Clasificador de intenciones (rule-based + ML)
├── task-decomposer/       # Descomposición de tareas complejas
├── router/               # Enrutamiento a agentes
├── response-aggregator/  # Agregación de respuestas
├── saga-manager/         # Gestión de transacciones distribuidas
├── circuit-breaker/      # Circuit breakers para resiliencia
└── session-manager/      # Gestión de estado de sesión
```

### Comunicación
- **Entrada:** REST/GraphQL desde clientes
- **Salida (async):** Kafka Producer a topics específicos
- **Salida (sync):** REST Client para tareas críticas
- **Respuestas:** Kafka Consumer desde agentes
- **Estado:** Redis con TTL-based expiration

## Implementación Inicial

Voy a crear la estructura base del Orchestrator:

### 1. Configuración de NestJS
```typescript
// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Configuración de validación
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }));
  
  // Configuración CORS
  app.enableCors();
  
  // Configuración Swagger
  const config = new DocumentBuilder()
    .setTitle('Agricultural Platform - Orchestrator API')
    .setDescription('Master Orchestrator Agent (AGENT-001) API documentation')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
  
  await app.listen(3000);
  console.log(`Orchestrator running on: ${await app.getUrl()}`);
}
bootstrap();
```

### 2. Módulo Principal
```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { KafkaModule } from './kafka/kafka.module';
import { RedisModule } from './redis/redis.module';
import { IntentClassifierModule } from './intent-classifier/intent-classifier.module';
import { TaskRouterModule } from './task-router/task-router.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    KafkaModule,
    RedisModule,
    IntentClassifierModule,
    TaskRouterModule,
    HealthModule,
  ],
})
export class AppModule {}
```

### 3. Configuración Kafka
```typescript
// src/kafka/kafka.module.ts
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { KafkaService } from './kafka.service';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'KAFKA_SERVICE',
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId: 'orchestrator',
            brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
          },
          consumer: {
            groupId: 'orchestrator-consumer',
          },
        },
      },
    ]),
  ],
  providers: [KafkaService],
  exports: [KafkaService],
})
export class KafkaModule {}
```

### 4. Clasificador de Intenciones
```typescript
// src/intent-classifier/intent-classifier.service.ts
import { Injectable } from '@nestjs/common';

export enum AgentIntent {
  WEATHER = 'weather',
  SOIL = 'soil',
  IRRIGATION = 'irrigation',
  CROP_HEALTH = 'crop_health',
  EROSION = 'erosion',
  FORECAST = 'forecast',
  PLANNING = 'planning',
  ADVISORY = 'advisory',
  STATISTICS = 'statistics',
  KNOWLEDGE = 'knowledge',
}

export interface IntentResult {
  intent: AgentIntent;
  confidence: number;
  parameters: Record<string, any>;
  targetAgents: string[];
}

@Injectable()
export class IntentClassifierService {
  private readonly intentPatterns = {
    [AgentIntent.WEATHER]: [
      'pronóstico', 'clima', 'temperatura', 'lluvia', 'humedad',
      'weather', 'forecast', 'temperature', 'rain', 'humidity'
    ],
    [AgentIntent.SOIL]: [
      'suelo', 'tierra', 'ph', 'textura', 'capacidad',
      'soil', 'land', 'ph', 'texture', 'capacity'
    ],
    [AgentIntent.IRRIGATION]: [
      'riego', 'agua', 'irrigación', 'necesidad agua',
      'irrigation', 'water', 'watering', 'water need'
    ],
    [AgentIntent.CROP_HEALTH]: [
      'cultivo', 'salud', 'ndvi', 'ndwi', 'estrés',
      'crop', 'health', 'ndvi', 'ndwi', 'stress'
    ],
    [AgentIntent.EROSION]: [
      'erosión', 'pérdida suelo', 'conservación',
      'erosion', 'soil loss', 'conservation'
    ],
  };

  classifyIntent(query: string, context?: any): IntentResult {
    const queryLower = query.toLowerCase();
    const results: Array<{ intent: AgentIntent; score: number }> = [];
    
    // Análisis basado en patrones
    for (const [intent, patterns] of Object.entries(this.intentPatterns)) {
      let score = 0;
      for (const pattern of patterns) {
        if (queryLower.includes(pattern.toLowerCase())) {
          score += 1;
        }
      }
      if (score > 0) {
        results.push({
          intent: intent as AgentIntent,
          score: score / patterns.length,
        });
      }
    }
    
    // Ordenar por puntuación
    results.sort((a, b) => b.score - a.score);
    
    const primaryIntent = results[0]?.intent || AgentIntent.ADVISORY;
    const confidence = results[0]?.score || 0.5;
    
    // Determinar agentes objetivo
    const targetAgents = this.mapIntentToAgents(primaryIntent);
    
    // Extraer parámetros
    const parameters = this.extractParameters(query, primaryIntent);
    
    return {
      intent: primaryIntent,
      confidence,
      parameters,
      targetAgents,
    };
  }
  
  private mapIntentToAgents(intent: AgentIntent): string[] {
    const agentMapping = {
      [AgentIntent.WEATHER]: ['AGENT-002'],
      [AgentIntent.SOIL]: ['AGENT-004'],
      [AgentIntent.IRRIGATION]: ['AGENT-007', 'AGENT-002', 'AGENT-004'],
      [AgentIntent.CROP_HEALTH]: ['AGENT-010', 'AGENT-003'],
      [AgentIntent.EROSION]: ['AGENT-008', 'AGENT-004', 'AGENT-002'],
      [AgentIntent.FORECAST]: ['AGENT-009', 'AGENT-002'],
      [AgentIntent.PLANNING]: ['AGENT-011', 'AGENT-004', 'AGENT-009'],
      [AgentIntent.ADVISORY]: ['AGENT-012'],
      [AgentIntent.STATISTICS]: ['AGENT-006'],
      [AgentIntent.KNOWLEDGE]: ['AGENT-014'],
    };
    
    return agentMapping[intent] || ['AGENT-012']; // Fallback a advisory
  }
  
  private extractParameters(query: string, intent: AgentIntent): Record<string, any> {
    const params: Record<string, any> = {};
    
    // Extraer coordenadas (patrón simple)
    const coordPattern = /(\d+\.\d+)[,\s]+(\d+\.\d+)/g;
    const coords = coordPattern.exec(query);
    if (coords) {
      params.latitude = parseFloat(coords[1]);
      params.longitude = parseFloat(coords[2]);
    }
    
    // Extraer fechas
    const datePattern = /\d{4}-\d{2}-\d{2}/g;
    const dates = query.match(datePattern);
    if (dates) {
      params.dates = dates;
    }
    
    // Extraer cultivos comunes
    const crops = ['maíz', 'trigo', 'soja', 'arroz', 'tomate', 'papa'];
    for (const crop of crops) {
      if (query.toLowerCase().includes(crop)) {
        params.crop = crop;
        break;
      }
    }
    
    return params;
  }
}
```

### 5. Enrutador de Tareas
```typescript
// src/task-router/task-router.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { KafkaService } from '../kafka/kafka.service';
import { IntentResult } from '../intent-classifier/intent-classifier.service';

export interface TaskRequest {
  id: string;
  userId: string;
  intent: IntentResult;
  timestamp: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  responses: Record<string, any>;
}

@Injectable()
export class TaskRouterService {
  private readonly logger = new Logger(TaskRouterService.name);
  private readonly activeTasks = new Map<string, TaskRequest>();
  
  constructor(private readonly kafkaService: KafkaService) {}
  
  async routeTask(userId: string, query: string, context?: any): Promise<string> {
    const taskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Crear tarea
    const task: TaskRequest = {
      id: taskId,
      userId,
      intent: this.intentClassifier.classifyIntent(query, context),
      timestamp: new Date(),
      status: 'pending',
      responses: {},
    };
    
    this.activeTasks.set(taskId, task);
    this.logger.log(`Task created: ${taskId} for user: ${userId}`);
    
    // Enrutar a agentes
    await this.dispatchToAgents(task);
    
    return taskId;
  }
  
  private async dispatchToAgents(task: TaskRequest): Promise<void> {
    const { intent } = task;
    
    for (const agentId of intent.targetAgents) {
      try {
        const message = {
          taskId: task.id,
          userId: task.userId,
          intent: intent.intent,
          parameters: intent.parameters,
          timestamp: new Date().toISOString(),
        };
        
        // Publicar en topic específico del agente
        const topic = `agent.${agentId.toLowerCase()}.tasks`;
        await this.kafkaService.publish(topic, message);
        
        this.logger.log(`Dispatched task ${task.id} to ${agentId} via topic ${topic}`);
      } catch (error) {
        this.logger.error(`Failed to dispatch to ${agentId}:`, error);
      }
    }
    
    // Actualizar estado
    task.status = 'processing';
    this.activeTasks.set(task.id, task);
  }
  
  async handleAgentResponse(agentId: string, taskId: string, response: any): Promise<void> {
    const task = this.activeTasks.get(taskId);
    if (!task) {
      this.logger.warn(`Received response for unknown task: ${taskId}`);
      return;
    }
    
    // Almacenar respuesta
    task.responses[agentId] = {
      ...response,
      receivedAt: new Date(),
    };
    
    // Verificar si todas las respuestas han llegado
    const expectedAgents = task.intent.targetAgents;
    const receivedAgents = Object.keys(task.responses);
    
    if (expectedAgents.every(agent => receivedAgents.includes(agent))) {
      task.status = 'completed';
      this.logger.log(`Task ${taskId} completed with responses from all agents`);
      
      // Notificar al usuario (vía WebSocket o cola de notificaciones)
      await this.notifyUserCompletion(task);
      
      // Limpiar después de un tiempo
      setTimeout(() => {
        this.activeTasks.delete(taskId);
      }, 300000); // 5 minutos
    }
    
    this.activeTasks.set(taskId, task);
  }
  
  private async notifyUserCompletion(task: TaskRequest): Promise<void> {
    // Implementar notificación al usuario
    const notification = {
      userId: task.userId,
      taskId: task.id,
      status: 'completed',
      timestamp: new Date().toISOString(),
      responses: task.responses,
    };
    
    await this.kafkaService.publish('user.notifications', notification);
  }
  
  getTaskStatus(taskId: string): TaskRequest | null {
    return this.activeTasks.get(taskId) || null;
  }
}
```

### 6. Controlador REST Principal
```typescript
// src/orchestrator/orchestrator.controller.ts
import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TaskRouterService } from '../task-router/task-router.service';
import { IntentClassifierService } from '../intent-classifier/intent-classifier.service';

class QueryRequestDto {
  query: string;
  userId: string;
  context?: Record<string, any>;
}

class TaskStatusResponseDto {
  taskId: string;
  status: string;
  intent: string;
  confidence: number;
  responses: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

@ApiTags('orchestrator')
@Controller('orchestrator')
export class OrchestratorController {
  constructor(
    private readonly taskRouter: TaskRouterService,
    private readonly intentClassifier: IntentClassifierService,
  ) {}

  @Post('query')
  @ApiOperation({ summary: 'Process a user query' })
  @ApiResponse({ status: 201, description: 'Task created successfully' })
  async processQuery(@Body() request: QueryRequestDto) {
    const taskId = await this.taskRouter.routeTask(
      request.userId,
      request.query,
      request.context,
    );
    
    return {
      taskId,
      message: 'Query processing started',
      timestamp: new Date(),
    };
  }

  @Get('task/:taskId')
  @ApiOperation({ summary: 'Get task status' })
  @ApiResponse({ status: 200, type: TaskStatusResponseDto })
  async getTaskStatus(@Param('taskId') taskId: string) {
    const task = this.taskRouter.getTaskStatus(taskId);
    
    if (!task) {
      return {
        error: 'Task not found',
        taskId,
      };
    }
    
    return {
      taskId: task.id,
      status: task.status,
      intent: task.intent.intent,
      confidence: task.intent.confidence,
      responses: task.responses,
      createdAt: task.timestamp,
      updatedAt: new Date(),
    };
  }

  @Post('classify')
  @ApiOperation({ summary: 'Classify intent without processing' })
  async classifyIntent(@Body() request: { query: string; context?: any }) {
    const intent = this.intentClassifier.classifyIntent(request.query, request.context);
    
    return {
      intent: intent.intent,
      confidence: intent.confidence,
      parameters: intent.parameters,
      targetAgents: intent.targetAgents,
      timestamp: new Date(),
    };
  }
}
```

## Configuración de Despliegue

### Variables de Entorno (.env)
```env
# Servidor
NODE_ENV=development
PORT=3000

# Kafka
KAFKA_BROKER=localhost:9092
KAFKA_CLIENT_ID=orchestrator

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Base de Datos
DATABASE_URL=postgresql://agri_user:agri_password@localhost:5432/agricultural_platform

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

### Dockerfile
```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

FROM node:18-alpine

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./

EXPOSE 3000

CMD ["node", "dist/main.js"]
```

## Pruebas Unitarias

```typescript
// test/intent-classifier.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { IntentClassifierService, AgentIntent } from '../src/intent-classifier/intent-classifier.service';

describe('IntentClassifierService', () => {
  let service: IntentClassifierService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [IntentClassifierService],
    }).compile();

    service = module.get<IntentClassifierService>(IntentClassifierService);
  });

  it('should classify weather intent', () => {
    const result = service.classifyIntent('¿Cuál es el pronóstico del clima para mañana?');
    expect(result.intent).toBe(AgentIntent.WEATHER);
    expect(result.confidence).toBeGreaterThan(0.5);
    expect(result.targetAgents).toContain('AGENT-002');
  });

  it('should classify irrigation intent', () => {
    const result = service.classifyIntent('Necesito saber cuánto regar mi cultivo de maíz');
    expect(result.intent).toBe(AgentIntent.IRRIGATION);
    expect(result.targetAgents).toContain('AGENT-007');
  });

  it('should extract coordinates', () => {
    const result = service.classifyIntent('Clima en 10.123, -66.456');
    expect(result.parameters.latitude).toBe(10.123);
    expect(result.parameters.longitude).toBe(-66.456);
  });
});
```

## Métricas y Monitoreo

### Métricas Clave
1. **Tasa de clasificación correcta:** >95%
2. **Latencia de enrutamiento:** <100ms p95
3. **Tasa de finalización de tareas:** >99%
4. **Tiempo de respuesta del circuito:** <50ms
5. **Disponibilidad:** 99.9%

### Health Checks
```typescript
// src/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HttpHealthIndicator } from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private http: HttpHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.http.pingCheck('orchestrator', 'http://localhost:3000'),
      () => ({
        kafka: { status: 'up' }, // Implementar check real
        redis: { status: 'up' }, // Implementar check real
        database: { status: 'up' }, // Implementar check real
      }),
    ]);
  }
}
```

## Integración con Otros Agentes

### Topics Kafka
- `orchestrator.tasks` - Tareas desde el orchestrator
- `agent.{agent-id}.tasks` - Tareas específicas por agente
- `agent.{agent-id}.responses` - Respuestas de agentes
- `user.notifications` - Notificaciones a usuarios

### Protocolo de Mensajes
```json
{
  "messageId": "uuid-v4",
  "correlationId": "uuid-v4",
  "timestamp": "ISO-8601",
  "sourceAgent": "AGENT-001",
  "messageType": "REQUEST|RESPONSE|EVENT|COMMAND",
  "priority": "CRITICAL|HIGH|MEDIUM|LOW",
  "ttl": 3600,
  "payload": {
    "taskId": "task_123",
    "userId": "user_456",
    "intent": "weather",
    "parameters": {
      "latitude": 10.123,
      "longitude": -66.456
    }
  }
}
```

## Próximos Pasos

1. **Implementar Circuit Breaker** para resiliencia
2. **Agregar ML** para clasificación de intenciones más precisa
3. **Implementar Saga Manager** para transacciones distribuidas
4. **Agregar caching** de respuestas frecuentes
5. **Implementar rate limiting** por usuario
6. **Agregar tracing** distribuido (OpenTelemetry)

---

**Estado:** En desarrollo - Fase 1  
**Última actualización:** 2026-08-30  
**Responsable:** Engineering Team