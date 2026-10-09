import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as dns from 'dns';
import { AppModule } from './app.module';

// Render tiene IPv6 parcialmente roto hacia el SMTP de Gmail (ENETUNREACH en
// 2607:f8b0:...). Forzar IPv4 en la resolución DNS evita que nodemailer intente
// el camino IPv6 y falle con timeout. Sin esto, el envío de correo es aleatorio.
dns.setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Permite cierre limpio (graceful shutdown) al recibir señal: relevante con
  // el cron de alertas para no cortar un ciclo a medias.
  app.enableShutdownHooks();

  app.enableCors();

  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
  }));

  const config = new DocumentBuilder()
    .setTitle('Farmer Advisory Agent')
    .setDescription('BUSL-001 - Irrigation recommendations and alerts for farmers')
    .setVersion('1.0.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = process.env.PORT || 3012;
  await app.listen(port, '0.0.0.0');
  console.log(`[BUSL-001] Farmer Advisory Service running on port ${port}`);
}
bootstrap();
