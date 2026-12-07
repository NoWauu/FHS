import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { z } from 'zod';
import {
  createContentSchemas,
  lexiqueBrutFileSchema,
  sourcesFileSchema,
  type Acteurs,
  type ChapitreMeta,
  type Chiffres,
  type Controverse,
  type Frise,
  type Lexique,
  type Maintenant,
  type Positions,
  type Profils,
  type SiteMeta,
  type SourceEntry,
} from './content.schema';
import { MarkdownRenderer, type TocEntry } from './markdown/markdown.renderer';

/** Emplacement de chaque fichier, relatif à content/. */
export const CONTENT_FILES = {
  site: 'site.yaml',
  sources: 'donnees/sources.yaml',
  lexique: 'donnees/lexique.yaml',
  maintenant: 'donnees/maintenant.yaml',
  controverse: 'donnees/controverse.yaml',
  profils: 'donnees/profils.yaml',
  frise: 'donnees/frise.yaml',
  acteurs: 'donnees/acteurs.yaml',
  chiffres: 'donnees/chiffres.yaml',
  positions: 'donnees/positions.yaml',
  chapitres: 'chapitres',
} as const;

export interface ContentIssue {
  fichier: string;
  champ: string;
  message: string;
}

/** Levée quand content/ contient des erreurs : liste toutes les erreurs d'un coup. */
export class ContentValidationError extends Error {
  constructor(public readonly issues: ContentIssue[]) {
    super(
      `Contenu invalide (${issues.length} erreur${issues.length > 1 ? 's' : ''}) :\n` +
        issues.map((i) => `  • ${i.fichier} › ${i.champ} : ${i.message}`).join('\n'),
    );
    this.name = 'ContentValidationError';
  }
}

export interface Source extends SourceEntry {
  /** Numéro affiché dans les appels de note : ordre dans sources.yaml. */
  numero: number;
}

export interface Chapitre extends ChapitreMeta {
  fichier: string;
  html: string;
  toc: TocEntry[];
  /** Sources citées dans le chapitre, dans l'ordre d'apparition. */
  cites: string[];
  minutesDeLecture: number;
}

export interface SiteContent {
  site: SiteMeta;
  maintenant: Maintenant;
  controverse: Controverse;
  profils: Profils;
  frise: Frise;
  acteurs: Acteurs;
  chiffres: Chiffres;
  positions: Positions;
  lexique: Lexique;
  chapitres: Chapitre[];
  sources: Source[];
}

export interface LoadOptions {
  showEditorialFlags: boolean;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const WORDS_PER_MINUTE = 230;

/**
 * Lit, valide et rend tout le dossier content/.
 * Ne renvoie un résultat que si tout est valide ; sinon lève ContentValidationError.
 */
export function loadContent(contentDir: string, options: LoadOptions): SiteContent {
  const issues: ContentIssue[] = [];

  const readYaml = (fichier: string): unknown => {
    const path = join(contentDir, fichier);
    if (!existsSync(path)) {
      issues.push({ fichier, champ: '(fichier)', message: 'fichier introuvable' });
      return undefined;
    }
    try {
      return parseYaml(readFileSync(path, 'utf8'));
    } catch (error) {
      issues.push({ fichier, champ: '(syntaxe YAML)', message: (error as Error).message });
      return undefined;
    }
  };

  const validate = <S extends z.ZodTypeAny>(
    schema: S,
    data: unknown,
    fichier: string,
  ): z.output<S> | undefined => {
    if (data === undefined) return undefined;
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      issues.push({ fichier, champ: issue.path.join('.') || '(racine)', message: issue.message });
    }
    return undefined;
  };

  // Phase 1 : sources et lexique, sans lesquels le Markdown ne peut pas être rendu.
  const sourcesFile = validate(
    sourcesFileSchema,
    readYaml(CONTENT_FILES.sources),
    CONTENT_FILES.sources,
  );
  const lexiqueYaml = readYaml(CONTENT_FILES.lexique);
  const lexiqueBrut = validate(lexiqueBrutFileSchema, lexiqueYaml, CONTENT_FILES.lexique);
  if (!sourcesFile || !lexiqueBrut) throw new ContentValidationError(issues);

  const sources: Source[] = sourcesFile.sources.map((source, index) => ({
    ...source,
    numero: index + 1,
  }));

  const renderer = new MarkdownRenderer({
    sources: new Map(sources.map((s) => [s.id, s])),
    termes: new Map(lexiqueBrut.termes.map((t) => [t.id, t])),
    showEditorialFlags: options.showEditorialFlags,
  });
  const schemas = createContentSchemas(renderer);

  // Phase 2 : tout le reste, Markdown compris.
  const parsed = {
    site: validate(schemas.site, readYaml(CONTENT_FILES.site), CONTENT_FILES.site),
    lexique: validate(schemas.lexique, lexiqueYaml, CONTENT_FILES.lexique),
    maintenant: validate(
      schemas.maintenant,
      readYaml(CONTENT_FILES.maintenant),
      CONTENT_FILES.maintenant,
    ),
    controverse: validate(
      schemas.controverse,
      readYaml(CONTENT_FILES.controverse),
      CONTENT_FILES.controverse,
    ),
    profils: validate(schemas.profils, readYaml(CONTENT_FILES.profils), CONTENT_FILES.profils),
    frise: validate(schemas.frise, readYaml(CONTENT_FILES.frise), CONTENT_FILES.frise),
    acteurs: validate(schemas.acteurs, readYaml(CONTENT_FILES.acteurs), CONTENT_FILES.acteurs),
    chiffres: validate(schemas.chiffres, readYaml(CONTENT_FILES.chiffres), CONTENT_FILES.chiffres),
    positions: validate(
      schemas.positions,
      readYaml(CONTENT_FILES.positions),
      CONTENT_FILES.positions,
    ),
  };

  const chapitres = loadChapters(contentDir, renderer, schemas.chapitreMeta, issues);

  // Références croisées entre fichiers.
  const slugs = new Set(chapitres.map((c) => c.slug));
  parsed.frise?.evenements.forEach((evenement, index) => {
    if (evenement.chapitre && !slugs.has(evenement.chapitre)) {
      issues.push({
        fichier: CONTENT_FILES.frise,
        champ: `evenements.${index}.chapitre`,
        message: `chapitre « ${evenement.chapitre} » introuvable (slugs : ${[...slugs].join(', ')})`,
      });
    }
  });

  if (issues.length > 0) throw new ContentValidationError(issues);

  return {
    ...(parsed as { [K in keyof typeof parsed]: NonNullable<(typeof parsed)[K]> }),
    chapitres,
    sources,
  };
}

function loadChapters(
  contentDir: string,
  renderer: MarkdownRenderer,
  metaSchema: z.ZodType<ChapitreMeta, z.ZodTypeDef, unknown>,
  issues: ContentIssue[],
): Chapitre[] {
  const dir = join(contentDir, CONTENT_FILES.chapitres);
  if (!existsSync(dir)) {
    issues.push({ fichier: CONTENT_FILES.chapitres, champ: '(dossier)', message: 'introuvable' });
    return [];
  }

  const chapitres: Chapitre[] = [];
  for (const name of readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()) {
    const fichier = `${CONTENT_FILES.chapitres}/${name}`;
    const raw = readFileSync(join(dir, name), 'utf8');
    const match = FRONTMATTER.exec(raw);
    if (!match) {
      issues.push({ fichier, champ: '(en-tête)', message: 'en-tête YAML « --- » manquant' });
      continue;
    }

    let frontmatter: unknown;
    try {
      frontmatter = parseYaml(match[1]);
    } catch (error) {
      issues.push({ fichier, champ: '(en-tête YAML)', message: (error as Error).message });
      continue;
    }

    const meta = metaSchema.safeParse(frontmatter);
    if (!meta.success) {
      for (const issue of meta.error.issues) {
        issues.push({ fichier, champ: issue.path.join('.'), message: issue.message });
      }
      continue;
    }

    const body = match[2];
    const doc = renderer.renderDocument(body, (message) =>
      issues.push({ fichier, champ: '(texte)', message }),
    );
    const words = body.split(/\s+/).filter(Boolean).length;
    chapitres.push({
      ...meta.data,
      fichier,
      html: doc.html,
      toc: doc.toc,
      cites: doc.cites,
      minutesDeLecture: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    });
  }

  const seen = new Set<string>();
  for (const chapitre of chapitres) {
    if (seen.has(chapitre.slug)) {
      issues.push({
        fichier: chapitre.fichier,
        champ: 'slug',
        message: `slug « ${chapitre.slug} » déjà utilisé par un autre chapitre`,
      });
    }
    seen.add(chapitre.slug);
  }

  return chapitres.sort((a, b) => a.ordre - b.ordre);
}
