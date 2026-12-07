import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { RequestLoggerMiddleware } from './common/request-logger.middleware';
import { ConfigModule } from './config/config.module';
import { DebugController } from './site/debug.controller';
import { SiteController } from './site/site.controller';
import { SiteModule } from './site/site.module';

@Module({
  imports: [ConfigModule, SiteModule],
  providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Pages uniquement : les fichiers statiques (CSS, JS, images) ne sont pas journalisés.
    consumer.apply(RequestLoggerMiddleware).forRoutes(SiteController, DebugController);
  }
}
