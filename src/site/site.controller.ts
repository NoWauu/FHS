import { Controller, Get, Param, Render } from '@nestjs/common';
import { SitePresenter } from './site.presenter';

/** Les pages du site. Chaque route renvoie les données d'un gabarit de views/pages. */
@Controller()
export class SiteController {
  constructor(private readonly presenter: SitePresenter) {}

  @Get()
  @Render('pages/accueil')
  home() {
    return this.presenter.home();
  }

  @Get('dossier/:slug')
  @Render('pages/chapitre')
  chapter(@Param('slug') slug: string) {
    return this.presenter.chapter(slug);
  }

  @Get('sources')
  @Render('pages/sources')
  sources() {
    return this.presenter.sources();
  }
}
