import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { loadAppConfig } from './config/app.config';
import { configureApp } from './configure-app';

async function bootstrap(): Promise<void> {
  const config = loadAppConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger:
      config.env === 'production'
        ? ['log', 'warn', 'error']
        : ['log', 'warn', 'error', 'debug', 'verbose'],
  });

  configureApp(app, config);
  await app.listen(config.port);

  const logger = new Logger('Démarrage');
  logger.log(`Site prêt : http://localhost:${config.port} (${config.env})`);
  if (config.env !== 'production') {
    logger.log(`Contenu brut : http://localhost:${config.port}/__debug/content`);
  }
}

void bootstrap();
