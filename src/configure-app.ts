import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { AppConfig } from './config/app.config';
import { PUBLIC_DIR, ROOT_DIR } from './config/paths';
import { setupViews } from './views/nunjucks.setup';

/**
 * Bibliothèques d'animation servies telles quelles depuis node_modules (versions fixées par
 * package-lock.json), sans étape de build. Elles sont déclarées dans l'import map de
 * views/layouts/base.njk : `import { gsap } from 'gsap'` fonctionne dans public/js/.
 */
const VENDOR: ReadonlyArray<{ prefix: string; dir: string }> = [
  { prefix: '/vendor/gsap/', dir: 'node_modules/gsap' },
  { prefix: '/vendor/lenis/', dir: 'node_modules/lenis/dist' },
];

/**
 * Réglages communs au serveur (main.ts) et aux tests e2e :
 * un seul endroit, donc aucun écart entre ce qui est testé et ce qui tourne.
 */
export function configureApp(app: NestExpressApplication, config: AppConfig): void {
  app.disable('x-powered-by');
  setupViews(app, config);
  const maxAge = config.env === 'production' ? '7d' : 0;
  app.useStaticAssets(PUBLIC_DIR, { maxAge, index: false });
  for (const { prefix, dir } of VENDOR) {
    app.useStaticAssets(join(ROOT_DIR, dir), { prefix, maxAge, index: false });
  }
}
