import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AppConfig } from './config/app.config';
import { PUBLIC_DIR } from './config/paths';
import { setupViews } from './views/nunjucks.setup';

/**
 * Réglages communs au serveur (main.ts) et aux tests e2e :
 * un seul endroit, donc aucun écart entre ce qui est testé et ce qui tourne.
 */
export function configureApp(app: NestExpressApplication, config: AppConfig): void {
  app.disable('x-powered-by');
  setupViews(app, config);
  app.useStaticAssets(PUBLIC_DIR, {
    maxAge: config.env === 'production' ? '7d' : 0,
    index: false,
  });
}
