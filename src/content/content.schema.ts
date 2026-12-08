import { z } from 'zod';
import type { MarkdownRenderer } from './markdown/markdown.renderer';

/*
 * Schémas des fichiers de content/.
 *
 * Chaque fichier YAML est validé ici avant d'arriver dans une vue : un champ manquant,
 * une faute de frappe dans un identifiant ou une source inconnue produisent une erreur
 * qui nomme le fichier et le chemin du champ (ex. « frise.yaml › evenements.3.texte »).
 *
 * Les champs Markdown (`markdown`, `markdownInline`) sont convertis en HTML pendant
 * la validation : dans les vues, ils s'affichent avec le filtre `| safe`.
 */

// ---------------------------------------------------------------------------
// Briques communes
// ---------------------------------------------------------------------------

export const idSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'identifiant en kebab-case attendu (ex. « cour-supreme-2024 »)',
  );

/** AAAA, AAAA-MM ou AAAA-MM-JJ. YAML lit « 2024 » comme un nombre : on le convertit. */
export const dateSchema = z.coerce
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'date attendue au format AAAA, AAAA-MM ou AAAA-MM-JJ');

/** Les familles d'acteurs : chacune a sa couleur dans assets/styles/theme.css. */
export const familleSchema = z.enum(['torah', 'etat', 'droit', 'societe', 'evenement']);
export type Famille = z.infer<typeof familleSchema>;

/** Vérifie qu'une liste d'objets n'a pas deux fois le même `id`. */
function uniqueIds<T extends { id: string }>(items: T[], ctx: z.RefinementCtx): void {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'id'],
        message: `identifiant en double « ${item.id} »`,
      });
    }
    seen.add(item.id);
  });
}

// ---------------------------------------------------------------------------
// Phase 1 : fichiers sans Markdown (nécessaires pour construire le moteur Markdown)
// ---------------------------------------------------------------------------

export const sourceSchema = z.object({
  id: idSchema,
  titre: z.string().min(1),
  media: z.string().min(1),
  auteur: z.string().optional(),
  date: dateSchema.optional(),
  url: z
    .string()
    .refine(
      (v) => /^https?:\/\/\S+$/.test(v) || v.startsWith('/'),
      'URL complète (https://…) ou chemin du site (/images/…) attendu',
    )
    .optional(),
  langue: z.enum(['fr', 'en', 'he']).default('en'),
  type: z.enum(['presse', 'analyse', 'rapport', 'juridique', 'encyclopedie', 'groupe']),
  /** À passer à false une fois la source relue par le groupe. */
  aVerifier: z.boolean().default(false),
  note: z.string().optional(),
});
export type SourceEntry = z.infer<typeof sourceSchema>;

export const sourcesFileSchema = z.object({
  sources: z.array(sourceSchema).min(1).superRefine(uniqueIds),
});

/** Le lexique est lu deux fois : d'abord brut (pour connaître les termes), puis rendu. */
export const termeBrutSchema = z.object({
  id: idSchema,
  terme: z.string().min(1),
  hebreu: z.string().optional(),
  definition: z.string().min(1),
});

export const lexiqueBrutFileSchema = z.object({
  termes: z.array(termeBrutSchema).min(1).superRefine(uniqueIds),
});

// ---------------------------------------------------------------------------
// Phase 2 : fichiers avec Markdown (le moteur connaît maintenant sources et termes)
// ---------------------------------------------------------------------------

export function createContentSchemas(md: MarkdownRenderer) {
  const markdown = z
    .string()
    .min(1)
    .transform((src, ctx) =>
      md.renderBlock(src, (message) => ctx.addIssue({ code: z.ZodIssueCode.custom, message })),
    );

  const markdownInline = z
    .string()
    .min(1)
    .transform((src, ctx) =>
      md.renderInline(src, (message) => ctx.addIssue({ code: z.ZodIssueCode.custom, message })),
    );

  const site = z.object({
    titre: z.string(),
    titreCourt: z.string(),
    sousTitre: z.string(),
    description: z.string(),
    miseAJour: dateSchema,
    auteurs: z.array(z.string()).min(1),
    formation: z.string(),
    cours: z.string(),
    encadrants: z.array(z.string()),
    dateRendu: dateSchema,
    methode: markdown,
    navigation: z.array(z.object({ ancre: z.string(), libelle: z.string() })).min(1),
  });

  const maintenant = z.object({
    annee: z.number().int(),
    acte: z.string(),
    situation: z.string(),
    titre: z.string(),
    chapo: markdown,
    prologue: z.object({
      invite: z.string(),
      scenes: z
        .array(
          z.object({
            id: idSchema,
            annee: z.coerce.string(),
            chiffre: z.number().int().nonnegative(),
            libelle: z.string(),
            texte: markdownInline,
            unite: z.string(),
            points: z
              .object({
                total: z.number().int().positive().max(100_000),
                allumes: z.number().int().nonnegative(),
                disposition: z.enum(['bloc', 'disperse']).default('bloc'),
              })
              .refine((p) => p.allumes <= p.total, {
                message: '« allumes » ne peut pas dépasser « total »',
              }),
          }),
        )
        .min(1)
        .max(8)
        .superRefine(uniqueIds),
    }),
    faits: z.array(z.object({ date: dateSchema, titre: z.string(), texte: markdownInline })).min(1),
    knesset: z
      .object({
        titre: z.string(),
        sieges: z.number().int().positive().max(400),
        majorite: z.number().int().positive(),
        blocs: z
          .array(
            z.object({
              id: idSchema,
              nom: z.string(),
              sieges: z.number().int().nonnegative(),
              couleur: z.enum(['etat', 'societe', 'torah', 'droit', 'neutre']),
            }),
          )
          .min(1)
          .superRefine(uniqueIds),
        etapes: z
          .array(
            z.object({
              id: idSchema,
              montre: z.array(idSchema).default([]),
              compte: idSchema.optional(),
              souligne: idSchema.optional(),
              texte: markdownInline,
            }),
          )
          .min(1)
          .superRefine(uniqueIds),
      })
      .superRefine((k, ctx) => {
        const somme = k.blocs.reduce((total, bloc) => total + bloc.sieges, 0);
        if (somme !== k.sieges) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['blocs'],
            message: `les blocs totalisent ${somme} sièges au lieu de ${k.sieges}`,
          });
        }
        const blocs = new Set(k.blocs.map((bloc) => bloc.id));
        k.etapes.forEach((etape, index) => {
          for (const id of [...etape.montre, etape.compte, etape.souligne]) {
            if (id && !blocs.has(id)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['etapes', index],
                message: `bloc inconnu « ${id} » (blocs : ${[...blocs].join(', ')})`,
              });
            }
          }
        });
      }),
    transition: z.string(),
    questions: z.array(z.object({ question: z.string(), texte: markdownInline })).min(1),
    conclusion: markdown,
  });

  const controverse = z.object({
    titre: z.string(),
    tissu: z.object({
      titre: z.string(),
      etapes: z
        .array(
          z.object({
            id: idSchema,
            vue: z.enum(['drapeau', 'tallit', 'lectures']),
            texte: markdownInline,
          }),
        )
        .min(1)
        .max(6)
        .superRefine(uniqueIds),
    }),
    introduction: markdown,
    problematique: z.string(),
    tensions: z
      .array(
        z.object({
          id: idSchema,
          titre: z.string(),
          question: z.string(),
          famille: familleSchema,
          texte: markdownInline,
        }),
      )
      .min(1)
      .superRefine(uniqueIds),
  });

  const profils = z.object({
    titre: z.string(),
    intro: markdownInline,
    profils: z
      .array(
        z.object({
          id: idSchema,
          libelle: z.string(),
          statut: z.string(),
          niveau: z.enum(['obligatoire', 'conteste', 'volontaire']),
          texte: markdown,
        }),
      )
      .min(1)
      .superRefine(uniqueIds),
  });

  const frise = z
    .object({
      titre: z.string(),
      intro: markdownInline,
      actes: z
        .array(z.object({ numero: z.number().int(), titre: z.string(), periode: z.string() }))
        .min(1),
      evenements: z
        .array(
          z.object({
            id: idSchema,
            annee: z.number().int(),
            date: dateSchema.optional(),
            acte: z.number().int(),
            famille: familleSchema,
            titre: z.string(),
            texte: markdown,
            chapitre: idSchema.optional(),
            tampon: z.string().max(24).optional(),
          }),
        )
        .min(1)
        .superRefine(uniqueIds),
    })
    .superRefine((value, ctx) => {
      const actes = new Set(value.actes.map((acte) => acte.numero));
      value.evenements.forEach((evenement, index) => {
        if (!actes.has(evenement.acte)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['evenements', index, 'acte'],
            message: `acte ${evenement.acte} absent de la liste « actes »`,
          });
        }
      });
    });

  const acteur = z.object({
    id: idSchema,
    nom: z.string(),
    role: z.string(),
    famille: familleSchema,
    texte: markdownInline,
    encadres: z.array(z.object({ titre: z.string(), texte: markdownInline })).default([]),
    position: z.object({
      colonne: z.number().int().min(1).max(3),
      ligne: z.number().int().min(1),
      hauteur: z.number().int().min(1).default(1),
    }),
  });

  const lien = z.object({
    de: idSchema,
    vers: idSchema,
    type: z.enum(['conflit', 'soutien', 'juridique']),
    pointille: z.boolean().default(false),
    libelle: z.string(),
  });

  const carte = z
    .object({
      id: idSchema,
      annee: z.number().int(),
      acte: z.string(),
      titre: z.string(),
      enjeu: markdownInline,
      colonnes: z.array(z.string()).length(3),
      contexte: z.array(markdownInline).default([]),
      legendePointille: z.string(),
      sourcesCarte: z.string(),
      image: z.string().startsWith('/'),
      acteurs: z.array(acteur).min(1).superRefine(uniqueIds),
      liens: z.array(lien),
    })
    .superRefine((value, ctx) => {
      const ids = new Set(value.acteurs.map((a) => a.id));
      value.liens.forEach((l, index) => {
        for (const key of ['de', 'vers'] as const) {
          if (!ids.has(l[key])) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['liens', index, key],
              message: `acteur « ${l[key]} » introuvable dans la carte « ${value.id} »`,
            });
          }
        }
      });
    });

  const acteurs = z.object({
    titre: z.string(),
    intro: markdownInline,
    cartes: z.array(carte).min(1).superRefine(uniqueIds),
  });

  const chiffreBase = {
    id: idSchema,
    titre: z.string(),
    texte: markdownInline,
  };
  const chiffre = z.discriminatedUnion('forme', [
    z.object({
      ...chiffreBase,
      forme: z.literal('unites'),
      total: z.number().int().positive(),
      surlignes: z.number().int().nonnegative(),
      unite: z.number().int().positive(),
      libelleTotal: z.string(),
      libelleSurlignes: z.string(),
    }),
    z.object({
      ...chiffreBase,
      forme: z.literal('barres'),
      unite: z.string(),
      max: z.number().positive(),
      barres: z
        .array(
          z.object({
            libelle: z.string(),
            valeur: z.number(),
            affichage: z.string(),
            accent: z.boolean().default(false),
          }),
        )
        .min(1),
    }),
    z.object({
      ...chiffreBase,
      forme: z.literal('tuile'),
      valeur: z.string(),
      legende: z.string(),
    }),
  ]);

  const chiffres = z.object({
    titre: z.string(),
    intro: markdownInline,
    chiffres: z.array(chiffre).min(1).superRefine(uniqueIds),
  });

  const positions = z.object({
    titre: z.string(),
    intro: markdownInline,
    camps: z
      .array(
        z.object({
          id: idSchema,
          titre: z.string(),
          famille: familleSchema,
          resume: markdownInline,
          arguments: z.array(z.object({ porteurs: z.string(), texte: markdownInline })).min(1),
        }),
      )
      .length(2),
    entreDeux: z.object({ titre: z.string(), texte: markdown }),
    donnees: z.object({ titre: z.string(), texte: markdown }),
  });

  const lexique = z.object({
    termes: z
      .array(termeBrutSchema.extend({ definition: markdownInline }))
      .min(1)
      .superRefine(uniqueIds),
  });

  const chapitreMeta = z.object({
    slug: idSchema,
    ordre: z.number().int(),
    titre: z.string(),
    sousTitre: z.string(),
    annee: z.number().int(),
    resume: z.string(),
  });

  return {
    site,
    maintenant,
    controverse,
    profils,
    frise,
    acteurs,
    chiffres,
    positions,
    lexique,
    chapitreMeta,
  };
}

type Schemas = ReturnType<typeof createContentSchemas>;
export type SiteMeta = z.output<Schemas['site']>;
export type Maintenant = z.output<Schemas['maintenant']>;
export type Controverse = z.output<Schemas['controverse']>;
export type Profils = z.output<Schemas['profils']>;
export type Frise = z.output<Schemas['frise']>;
export type Acteurs = z.output<Schemas['acteurs']>;
export type Carte = Acteurs['cartes'][number];
export type Chiffres = z.output<Schemas['chiffres']>;
export type Positions = z.output<Schemas['positions']>;
export type Lexique = z.output<Schemas['lexique']>;
export type ChapitreMeta = z.output<Schemas['chapitreMeta']>;
