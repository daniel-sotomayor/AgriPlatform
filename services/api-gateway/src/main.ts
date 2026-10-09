import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import * as dns from 'dns';
import { AppModule } from './app.module';
import { cacheControlMiddleware } from './common/cache-control.middleware';

// Render tiene IPv6 parcialmente roto hacia el SMTP de Gmail (ENETUNREACH en
// 2607:f8b0:...). Forzar IPv4 en la resolución DNS evita que nodemailer intente
// el camino IPv6 y falle con timeout. Sin esto, el envío de correo es aleatorio.
dns.setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Cabeceras de seguridad HTTP. CSP desactivada porque Swagger UI
  // (/api/docs) carga scripts inline; el resto de protecciones quedan activas.
  app.use(helmet({ contentSecurityPolicy: false }));

  // Caché HTTP de corta vida para GETs de lectura (auth/payments excluidos).
  app.use(cacheControlMiddleware);

  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.setGlobalPrefix('api/v1');

  const config = new DocumentBuilder()
    .setTitle('Agricultural Platform API')
    .setDescription('ORCH-001 - Master Orchestrator Agent')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('orchestrator', 'Request routing and intent classification')
    .addTag('parcels', 'Field/Parcel management')
    .addTag('health', 'System health checks')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`[ORCH-001] API Gateway running on: http://localhost:${port}`);
  console.log(`[ORCH-001] Swagger docs: http://localhost:${port}/api/docs`);
}

bootstrap();
