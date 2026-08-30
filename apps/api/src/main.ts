import { loadEnvironmentVariables } from '@sijaku/database';

// Load environment variables before any other imports
loadEnvironmentVariables();

import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { initAuth } from './auth/auth';
import { getApiPublicUrl, getCorsOrigins } from './config/runtime-env';
import {
  createSwaggerDocsAuthMiddleware,
  getSwaggerDocsAuthConfig,
} from './config/swagger-docs-auth';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Initialize Better Auth before starting the server
  await initAuth();

  const app = await NestFactory.create(AppModule, {
    bodyParser: false, // Required for Better Auth to handle raw request body
  });

  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // Enable CORS for frontend
  app.enableCors({
    origin: getCorsOrigins(),
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  // Enable validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Setup Swagger
  const config = new DocumentBuilder()
    .setTitle('SIJAKU API')
    .setDescription(
      'Sistem Informasi Penjadwalan Kuliah UISI - API Documentation',
    )
    .setVersion('2.0')
    .addBearerAuth()
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-API-Key',
        in: 'header',
        description: 'Server-to-server integration key',
      },
      'integrationApiKey',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  app
    .getHttpAdapter()
    .getInstance()
    .use(
      ['/api/docs', '/api/docs-json', '/api/docs-yaml'],
      createSwaggerDocsAuthMiddleware(getSwaggerDocsAuthConfig()),
    );
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  const publicUrl = getApiPublicUrl();
  logger.log(`Application is running on: ${publicUrl}`);
  logger.log(`API Documentation: ${publicUrl}/api/docs`);
}
void bootstrap();
