import type { NestExpressApplication } from '@nestjs/platform-express';
import nunjucks from 'nunjucks';
import type { AppConfig } from '../config/app.config';
import { VIEWS_DIR } from '../config/paths';
import { formatDateFr, formatNombre } from '../common/format';
import { frenchTypography } from '../content/markdown/text.utils';

/**
 * Configure Nunjucks comme moteur de vues d'Express.
 *
 * Hors production :
 *  - les gabarits sont relus à chaque requête (pas de cache) ;
 *  - afficher une variable inexistante ({{ fauteDeFrappe }}) lève une erreur au lieu
 *    d'afficher silencieusement du vide.
 */
export function setupViews(app: NestExpressApplication, config: AppConfig): nunjucks.Environment {
  const isProd = config.env === 'production';
  const env = nunjucks.configure(VIEWS_DIR, {
    autoescape: true,
    express: app.getHttpAdapter().getInstance(),
    noCache: !isProd,
    throwOnUndefined: !isProd,
    trimBlocks: true,
    lstripBlocks: true,
  });

  env.addFilter('dateFr', (iso: string | undefined) => formatDateFr(iso));
  env.addFilter('nombre', (value: number) => formatNombre(value));
  env.addFilter('typo', (value: string) => frenchTypography(value));
  /** Sérialise pour un <script type="application/json"> sans risque d'injection HTML. */
  env.addFilter(
    'json',
    (value: unknown) =>
      new nunjucks.runtime.SafeString(JSON.stringify(value).replace(/</g, '\\u003c')),
  );

  env.addGlobal('anneeCourante', new Date().getFullYear());

  app.setBaseViewsDir(VIEWS_DIR);
  app.setViewEngine('njk');
  return env;
}
