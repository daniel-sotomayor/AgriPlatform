import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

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
