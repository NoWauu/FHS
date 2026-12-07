import { Controller, Get, Inject, NotFoundException } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/app.config';
import { ContentService } from '../content/content.service';

/**
 * Outils de débogage, désactivés en production.
 * GET /__debug/content : tout le contenu tel que les vues le reçoivent (JSON).
 */
@Controller('__debug')
export class DebugController {
  constructor(
    private readonly content: ContentService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('content')
  dumpContent() {
    if (this.config.env === 'production') throw new NotFoundException();
    return { config: this.config, contenu: this.content.get() };
  }
}
