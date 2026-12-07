import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { performance } from 'node:perf_hooks';
import { APP_CONFIG, type AppConfig } from '../config/app.config';
import { CONTENT_DIR } from '../config/paths';
import { ContentValidationError, loadContent, type SiteContent } from './content.loader';

/**
 * Point d'accès unique au contenu du site.
 *
 * - En production, content/ est lu et validé une fois au démarrage : une erreur empêche le
 *   serveur de démarrer (mieux vaut un échec visible qu'une page à moitié vide).
 * - En développement (CONTENT_HOT_RELOAD), content/ est relu à chaque requête : on modifie un
 *   fichier, on rafraîchit la page. Une erreur s'affiche alors dans le navigateur.
 */
@Injectable()
export class ContentService implements OnModuleInit {
  private readonly logger = new Logger(ContentService.name);
  private cache: SiteContent | null = null;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  onModuleInit(): void {
    try {
      this.cache = this.load();
    } catch (error) {
      if (error instanceof ContentValidationError && this.config.contentHotReload) {
        // En rédaction, on laisse le serveur démarrer : l'erreur s'affichera dans la page.
        this.logger.error(error.message);
        return;
      }
      throw error;
    }
  }

  get(): SiteContent {
    if (this.config.contentHotReload || !this.cache) {
      this.cache = this.load();
    }
    return this.cache;
  }

  private load(): SiteContent {
    const start = performance.now();
    const content = loadContent(CONTENT_DIR, {
      showEditorialFlags: this.config.showEditorialFlags,
    });
    const ms = (performance.now() - start).toFixed(0);
    this.logger.debug(
      `content/ chargé en ${ms} ms : ${content.chapitres.length} chapitres, ` +
        `${content.sources.length} sources, ${content.frise.evenements.length} événements, ` +
        `${content.acteurs.cartes.length} cartes d’acteurs`,
    );
    return content;
  }
}
