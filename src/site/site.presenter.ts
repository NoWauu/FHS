import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/app.config';
import { formatDateFr } from '../common/format';
import { ContentService } from '../content/content.service';
import type { SiteContent, Source } from '../content/content.loader';
import { disposerHemicycle } from './hemicycle';

/** Ce que reçoit chaque gabarit de page, en plus de ses données propres. */
export interface BaseViewModel {
  site: SiteContent['site'];
  page: { titre: string; description: string; chemin: string };
  /** Données lues par public/js (bulles des appels de note et du lexique). */
  donneesClient: {
    sources: Record<string, ClientSource>;
    lexique: Record<string, ClientTerme>;
  };
  flags: { editorial: boolean };
}

interface ClientSource {
  numero: number;
  titre: string;
  media: string;
  date: string;
  url: string | null;
  aVerifier: boolean;
}

interface ClientTerme {
  terme: string;
  hebreu: string | null;
  definition: string;
}

/**
 * Prépare les données de chaque page. Les contrôleurs restent minces,
 * les gabarits ne font que de l'affichage : toute logique est ici.
 */
@Injectable()
export class SitePresenter {
  constructor(
    private readonly content: ContentService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  home() {
    const c = this.content.get();
    const actes = c.frise.actes.map((acte) => ({
      ...acte,
      evenements: c.frise.evenements.filter((e) => e.acte === acte.numero),
    }));

    return {
      ...this.base(c, { titre: c.site.titre, description: c.site.description, chemin: '/' }),
      maintenant: c.maintenant,
      knesset: this.knesset(c.maintenant.knesset),
      controverse: c.controverse,
      profils: c.profils,
      frise: { ...c.frise, actes },
      acteurs: {
        ...c.acteurs,
        cartes: c.acteurs.cartes.map((carte) => {
          const noms = new Map(carte.acteurs.map((a) => [a.id, a.nom]));
          return {
            ...carte,
            liens: carte.liens.map((lien) => ({
              ...lien,
              nomDe: noms.get(lien.de) ?? lien.de,
              nomVers: noms.get(lien.vers) ?? lien.vers,
            })),
          };
        }),
      },
      chiffres: c.chiffres,
      positions: c.positions,
      lexique: c.lexique,
      chapitres: c.chapitres,
    };
  }

  chapter(slug: string) {
    const c = this.content.get();
    const index = c.chapitres.findIndex((chapitre) => chapitre.slug === slug);
    if (index === -1) {
      throw new NotFoundException(`Aucun chapitre « ${slug} » dans content/chapitres.`);
    }
    const chapitre = c.chapitres[index];
    const sourcesById = new Map(c.sources.map((s) => [s.id, s]));

    return {
      ...this.base(c, {
        titre: `${chapitre.titre} | ${c.site.titreCourt}`,
        description: chapitre.resume,
        chemin: `/dossier/${chapitre.slug}`,
      }),
      chapitre,
      sourcesCitees: chapitre.cites
        .map((id) => sourcesById.get(id))
        .filter((s): s is Source => s !== undefined)
        .sort((a, b) => a.numero - b.numero),
      precedent: c.chapitres[index - 1] ?? null,
      suivant: c.chapitres[index + 1] ?? null,
      chapitres: c.chapitres,
    };
  }

  sources() {
    const c = this.content.get();
    return {
      ...this.base(c, {
        titre: `Sources | ${c.site.titreCourt}`,
        description: `Les ${c.sources.length} sources citées dans le dossier, numérotées comme dans le texte.`,
        chemin: '/sources',
      }),
      sources: c.sources,
      aVerifier: c.sources.filter((s) => s.aVerifier).length,
    };
  }

  /** Scène « Personne à 61 » : sièges placés, et ce qui manque à chaque bloc pour gouverner. */
  private knesset(k: SiteContent['maintenant']['knesset']) {
    const blocs = k.blocs.map((bloc) => ({
      ...bloc,
      manque: Math.max(0, k.majorite - bloc.sieges),
    }));
    const parId = new Map(blocs.map((bloc) => [bloc.id, bloc]));
    return {
      ...k,
      blocs,
      etapes: k.etapes.map((etape) => ({
        ...etape,
        bloc: etape.compte ? (parId.get(etape.compte) ?? null) : null,
      })),
      plan: disposerHemicycle(k.blocs, k.sieges),
    };
  }

  private base(c: SiteContent, page: BaseViewModel['page']): BaseViewModel {
    return {
      site: c.site,
      page,
      donneesClient: {
        sources: Object.fromEntries(
          c.sources.map((s) => [
            s.id,
            {
              numero: s.numero,
              titre: s.titre,
              media: s.media,
              date: formatDateFr(s.date),
              url: s.url ?? null,
              aVerifier: s.aVerifier && this.config.showEditorialFlags,
            },
          ]),
        ),
        lexique: Object.fromEntries(
          c.lexique.termes.map((t) => [
            t.id,
            { terme: t.terme, hebreu: t.hebreu ?? null, definition: t.definition },
          ]),
        ),
      },
      flags: { editorial: this.config.showEditorialFlags },
    };
  }
}
