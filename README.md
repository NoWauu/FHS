# La conscription des haredim en Israël

Site d'information immersif réalisé pour le cours FHS, *Études des controverses sociotechniques* (FISA3).
Auteurs : Robin Nahélou, Rafaël Touze, Samuel Nikiema, Mathilde Aimard-Fonteneau, Téo Lemesle.

Le site part de la situation actuelle (décembre 2026), puis remonte l'histoire (1948, 2023) pour
l'expliquer. Chaque fait renvoie à une source numérotée.

- **Accueil** : la situation aujourd'hui, « Avoir 18 ans en Israël », la controverse, la frise
  1948-2026, les trois cartes d'acteurs, les chiffres, les positions, les questions ouvertes,
  le dossier et le lexique.
- **Dossier** (`/dossier/:slug`) : chapitres longs, avec sommaire et sources du chapitre.
- **Sources** (`/sources`) : la bibliographie complète, dans l'ordre de numérotation.

## Démarrer

Node 20.11 ou plus récent.

```bash
npm install
npm run dev          # Tailwind en mode watch + NestJS en mode watch
```

Le site tourne sur <http://localhost:3000>. Modifier un fichier de `content/` suffit : la page se
met à jour au rechargement, sans redémarrer.

| Commande | Rôle |
|---|---|
| `npm run dev` | développement (CSS et serveur recompilés à chaque modification) |
| `npm run debug` | idem, avec l'inspecteur Node (`chrome://inspect`) |
| `npm run check:content` | valide tout `content/` sans lancer le serveur, liste les sources « à vérifier » |
| `npm test` | tests unitaires (Markdown, chargement du contenu) |
| `npm run test:e2e` | rend chaque page comme le vrai serveur |
| `npm run typecheck` | vérification TypeScript |
| `npm run build` puis `npm start` | version de production (`NODE_ENV=production`) |

Variables d'environnement : voir `.env.example` (`PORT`, `NODE_ENV`, `CONTENT_HOT_RELOAD`,
`SHOW_EDITORIAL_FLAGS`).

## Organisation

```
content/                  ← TOUT le texte du site (aucun texte dans le code)
  site.yaml               titre, auteurs, menu, date de mise à jour
  chapitres/*.md          chapitres du dossier (Markdown + en-tête YAML)
  donnees/
    sources.yaml          bibliographie : l'ordre du fichier donne les numéros [1], [2]…
    lexique.yaml          termes (avec hébreu) liés depuis le texte
    maintenant.yaml       ouverture : situation actuelle, compteur, faits récents, questions
    controverse.yaml      problématique et lignes de tension
    profils.yaml          « Avoir 18 ans en Israël »
    frise.yaml            actes et événements de la frise
    acteurs.yaml          les trois cartes d'acteurs (positions et relations)
    chiffres.yaml         graphiques et chiffres clés
    positions.yaml        les deux camps et leurs arguments
assets/styles/            ← CHARTE GRAPHIQUE (Tailwind v4)
  theme.css               couleurs, polices, tailles : le seul fichier à toucher pour changer de charte
  base.css                styles des éléments HTML
  composants.css          composants du site (classes sémantiques)
  main.css                point d'entrée (+ chargement des polices Google)
views/                    gabarits Nunjucks (layouts, pages, partials, macros)
public/                   fichiers servis tels quels (JS, images, favicon, CSS compilée)
  js/main.js              démarre les modules de public/js/modules/
src/                      serveur NestJS
  content/                lecture, validation (zod) et rendu Markdown du contenu
  site/                   routes, et « presenter » qui prépare les données des pages
  common/                 filtre d'erreurs, journal des requêtes, formats
  views/                  configuration de Nunjucks
```

## Écrire le contenu

### Citer une source

Dans n'importe quel texte (Markdown ou YAML) :

```markdown
La Cour suprême a tranché en juin 2024 [@loc-2024-cour-supreme].
Deux sources d'un coup [@loc-2024-cour-supreme; @idi-2024-decision-unanime].
```

L'identifiant est celui de `content/donnees/sources.yaml`. Une source ajoutée au fichier reçoit
automatiquement son numéro (position dans le fichier). Une source encore incertaine se marque :

```yaml
- id: exemple-2026
  titre: Titre de l'article
  media: Times of Israel
  date: 2026-12-01
  url: https://…
  langue: en
  type: presse
  aVerifier: true
  note: date à confirmer
```

En développement, ses appels de note s'affichent en jaune et la page `/sources` affiche un bandeau.
Rien de cela n'apparaît en production.

### Lier un terme du lexique

```markdown
Les étudiants de [[yeshiva]] …        ← terme exact du lexique
Les [[yeshivot|yeshiva]] …            ← texte affiché | identifiant du terme
```

### Ajouter un chapitre

Créer `content/chapitres/05-mon-chapitre.md` :

```markdown
---
slug: mon-chapitre
ordre: 5
titre: Titre du chapitre
sousTitre: Sous-titre
annee: 2026
resume: Une ou deux phrases pour la liste du dossier.
---

## Premier intertitre

Texte… [@une-source]
```

Les intertitres `##` alimentent le sommaire. La durée de lecture est calculée.

### Mettre à jour l'actualité

La situation politique de 2026 évolue vite. Avant chaque présentation, mettre à jour
`content/donnees/maintenant.yaml` (faits récents, « Situation au … ») et `miseAJour` dans
`content/site.yaml`.

## Changer la charte graphique

Tout est dans **`assets/styles/theme.css`** :

- **Couleurs** : `--color-fond`, `--color-encre`, `--color-accent`… ; les couleurs des camps
  (`--color-torah`, `--color-etat`, `--color-droit`, `--color-societe`) colorent cartes, frise et
  positions. Le bloc `[data-theme='papier']` définit le « mode lecture » clair.
- **Polices** : `--font-titre` (Barlow Condensed) et `--font-texte` (Frank Ruhl Libre, qui
  contient l'hébreu). Pour en changer, modifier aussi la ligne `@import url(…)` en tête de
  `assets/styles/main.css`.
- **Tailles et formes** : échelle typographique (`--text-*`), largeurs (`--container-*`), coin
  coupé des cartes (`--coin`), biais des bandeaux rouges (`--biais`).

Les noms Tailwind suivent ces jetons (`bg-fond`, `text-encre`, `font-titre`…). Les couleurs par
défaut de Tailwind sont désactivées : une couleur hors charte ne compile pas. Si vous changez les
couleurs des camps, vérifiez qu'elles restent distinguables par les personnes daltoniennes et
lisibles sur les deux fonds (sombre et papier).

## Déboguer

- **Erreur de contenu** : le serveur ne plante pas. La page affiche la liste des erreurs, avec le
  fichier et le champ (`chapitres/04-aujourdhui.md › (texte) : source inconnue « x »`). Même liste
  dans le terminal et avec `npm run check:content`.
- **`/__debug/content`** (hors production) : tout le contenu chargé, en JSON, tel que les
  gabarits le reçoivent.
- **Gabarits** : hors production, Nunjucks refuse les variables indéfinies et indique le gabarit
  et la ligne en cause.
- **JavaScript** : aucun build, le navigateur exécute les fichiers de `public/js/` tels quels.
  Ajouter `?debug` à l'URL (ou `localStorage.debug = '1'`) pour voir dans la console ce que fait
  chaque module. Une erreur dans un module n'empêche pas les autres de démarrer.
- **Requêtes** : chaque requête est journalisée dans le terminal avec son statut et sa durée.

Sans JavaScript, le site reste entièrement lisible : onglets dépliés, relations des cartes en
liste, appels de note qui mènent à la page des sources.
