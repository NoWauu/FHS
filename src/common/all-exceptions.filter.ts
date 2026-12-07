import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { APP_CONFIG, type AppConfig } from '../config/app.config';
import { ContentValidationError, type ContentIssue } from '../content/content.loader';

interface ErrorViewModel {
  statut: number;
  titre: string;
  message: string;
  /** Erreurs de contenu (fichier + champ), affichées hors production. */
  erreursContenu: ContentIssue[];
  /** Pile d'appel, affichée hors production. */
  pile: string | null;
}

/**
 * Transforme toute erreur en page lisible.
 * Hors production, la page montre le détail (erreurs de contenu, pile d'appel) :
 * c'est le premier endroit où regarder quand quelque chose casse.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Erreur');

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const model = this.toViewModel(exception);

    if (model.statut >= 500) {
      this.logger.error(`${req.method} ${req.originalUrl} -> ${model.statut}`, model.pile ?? '');
    } else {
      this.logger.warn(`${req.method} ${req.originalUrl} -> ${model.statut} (${model.message})`);
    }

    if (req.originalUrl.startsWith('/__debug') || !req.accepts('html')) {
      res.status(model.statut).json(model);
      return;
    }

    res.status(model.statut).render('pages/erreur', model, (renderError, html) => {
      if (renderError) {
        // Le gabarit d'erreur lui-même a échoué : on répond en texte brut.
        this.logger.error('Impossible d’afficher views/pages/erreur.njk', renderError.stack);
        res.type('text/plain').send(`${model.statut} ${model.titre}\n\n${model.message}`);
        return;
      }
      res.send(html);
    });
  }

  private toViewModel(exception: unknown): ErrorViewModel {
    const isProd = this.config.env === 'production';

    if (exception instanceof ContentValidationError) {
      return {
        statut: HttpStatus.INTERNAL_SERVER_ERROR,
        titre: 'Contenu invalide',
        message: isProd
          ? 'Le site est momentanément indisponible.'
          : 'Un ou plusieurs fichiers de content/ contiennent des erreurs. Corrigez-les puis rechargez la page.',
        erreursContenu: isProd ? [] : exception.issues,
        pile: null,
      };
    }

    if (exception instanceof HttpException) {
      const statut = exception.getStatus();
      return {
        statut,
        titre: statut === HttpStatus.NOT_FOUND ? 'Page introuvable' : 'Requête impossible',
        message:
          statut === HttpStatus.NOT_FOUND
            ? 'Cette adresse ne correspond à aucune page du dossier.'
            : exception.message,
        erreursContenu: [],
        pile: null,
      };
    }

    const error = exception instanceof Error ? exception : new Error(String(exception));
    return {
      statut: HttpStatus.INTERNAL_SERVER_ERROR,
      titre: 'Erreur du serveur',
      message: isProd ? 'Une erreur inattendue est survenue.' : error.message,
      erreursContenu: [],
      pile: isProd ? null : (error.stack ?? null),
    };
  }
}
