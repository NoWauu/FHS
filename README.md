# La conscription des haredim en Israël

Site d'information immersif réalisé pour le cours FHS, *Études des controverses sociotechniques* (FISA3).
Auteurs : Robin Nahélou, Rafaël Touze, Samuel Nikiema, Mathilde Aimard-Fonteneau, Téo Lemesle.

Le site part de la situation actuelle (décembre 2026), puis remonte l'histoire (1948, 2023) pour
l'expliquer. Chaque fait renvoie à une source numérotée.

- **Accueil** : un prologue où « chaque point est une personne » (400 étudiants en 1948,
  63 000 en 2024, 24 000 convocations), la situation aujourd'hui, l'hémicycle de la Knesset
  (« Personne à 61 »), « Le même tissu » (le drapeau d'Israël devient tallit, puis page d'étude), « Avoir 18 ans en Israël », la controverse, la frise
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
    maintenant.yaml       prologue (champ de points), situation actuelle, faits récents, hémicycle, questions
    controverse.yaml      scène du drapeau (« Le même tissu »), problématique et lignes de tension
    profils.yaml          « Avoir 18 ans en Israël »
    frise.yaml            actes et événements de la frise
    acteurs.yaml          les trois cartes d'acteurs (positions et relations)
    chiffres.yaml         graphiques et chiffres clés
    positions.yaml        les deux camps et leurs arguments
assets/styles/            ← CHARTE GRAPHIQUE (Tailwind v4)
  theme.css               couleurs, polices, tailles : le seul fichier à toucher pour changer de charte
  base.css                styles des éléments HTML
  composants.css          composants du site (classes sémantiques)
  scenes.css              scènes épinglées : hémicycle, drapeau
  mouvement.css           états initiaux des animations (et leurs garde-fous)
  main.css                point d'entrée (+ chargement des polices Google)
views/                    gabarits Nunjucks (layouts, pages, partials, macros)
public/                   fichiers servis tels quels (JS, images, favicon, CSS compilée)
  js/main.js              démarre les modules de public/js/modules/
  js/modules/mouvement.js animations (GSAP, Lenis), chargées à part
  js/modules/champ-points.js  le champ de points WebGL du prologue
  js/modules/drapeau.js   le drapeau WebGL de « Le même tissu » (tissu.js le relie au défilement)
  js/modules/hemicycle.js l'hémicycle de la Knesset (sièges placés par src/site/hemicycle.ts)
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

### Modifier le prologue (le champ de points)

Les scènes du prologue sont dans `maintenant.yaml`, sous `prologue.scenes` (1 à 8 scènes).
Chacune affiche un chiffre et dessine une foule :

```yaml
- id: exemptes-2024
  annee: 2024
  chiffre: 63000
  libelle: étudiants de yeshiva exemptés
  texte: "… [@jpost-2024-ben-gourion; @loc-2024-cour-supreme]."
  unite: "Un point = un étudiant. En jaune, l'effectif de 1948, pour comparer"
  points:
    total: 63000        # nombre de points dessinés (100 000 au plus)
    allumes: 400        # combien sont en couleur
    disposition: bloc   # bloc : les points allumés forment un carré au centre ; disperse : au hasard
```

Un point représente toujours une personne : si un chiffre change, changer aussi `total`.

### Modifier l'hémicycle (« Personne à 61 »)

Dans `maintenant.yaml`, sous `knesset`. Les blocs sont rangés de gauche à droite et doivent
totaliser `sieges` (sinon `check:content` signale l'erreur). Les sièges sont placés par
`src/site/hemicycle.ts` ; « il manque N sièges » est calculé à partir de `majorite`.

```yaml
blocs:
  - { id: netanyahou, nom: Bloc Netanyahou, sieges: 53, couleur: etat }  # couleur : famille de theme.css, ou neutre
etapes:
  - id: bloc-netanyahou
    montre: [netanyahou]   # blocs colorés à cette étape
    compte: netanyahou     # bloc dont le nombre s'affiche à côté de l'hémicycle
    souligne: netanyahou   # (facultatif) bloc qui clignote
    texte: "… [@toi-2026-resultats]."
```

### La scène « Le même tissu »

Dans `controverse.yaml`, sous `tissu` : une étape par écran, avec sa `vue` (`drapeau` : drapeau
complet ; `tallit` : l'étoile s'efface ; `lectures` : la caméra s'approche). Après la dernière
étape, la caméra plonge dans le blanc du tissu, qui prend la couleur de la section suivante.
Le motif suit les proportions de la loi sur le drapeau (220 × 160) et il est calculé dans le
shader de `public/js/modules/drapeau.js` (rien n'est une image).

### Tamponner une étape de la frise

Dans `frise.yaml`, `tampon: Invalidée` sur un événement imprime cette mention en tampon rouge
quand la frise atteint l'étape. Le tampon résume un fait déjà sourcé dans le texte de l'étape.

## Direction artistique : « Deux écritures »

Le site alterne entre deux mondes, et la controverse naît de leur frottement :

- **le monde de l'État** (par défaut) : nuit kaki, quadrillage de carte d'état-major, titres et
  chiffres au pochoir (comme sur les caisses et les registres militaires), lumière sodium ;
- **le monde de l'étude** (classe `.monde-etude`) : la page imprimée, encre sur papier, rubriques
  en rouge. La section « Deux principes face à face » reprend la mise en page d'une page de
  Talmud : le texte au centre, les commentaires dans les marges.

Pas de photo ni d'illustration : les données sont l'image (le champ de points, les unités, les
cartes d'acteurs). Toutes les figures sont dessinées à partir du contenu et renvoient à leurs sources.

## Changer la charte graphique

Tout est dans **`assets/styles/theme.css`** :

- **Couleurs** : `--color-fond`, `--color-encre`, `--color-accent`… ; les couleurs des camps
  (`--color-torah`, `--color-etat`, `--color-droit`, `--color-societe`) colorent cartes, frise et
  positions. Le bloc `[data-theme='papier'], .monde-etude` redéfinit les mêmes jetons pour le
  papier : il sert au « mode lecture » et aux sections du monde de l'étude.
- **Polices** : `--font-pochoir` (Big Shoulders Stencil, grands titres et chiffres),
  `--font-titre` (Big Shoulders, petits titres et interface) et `--font-texte` (Frank Ruhl Libre,
  qui contient l'hébreu). Pour en changer, modifier aussi la ligne `@import url(…)` en tête de
  `assets/styles/main.css`.
- **Tailles et formes** : échelle typographique (`--text-*`), largeurs (`--container-*`), coin
  coupé des cartes (`--coin`), courbes d'animation (`--ease-*`).
- **Champ de points** : ses couleurs sont lues dans `--color-encre-douce` (points éteints) et
  `--color-accent` (points allumés), et suivent le mode lecture.

Les noms Tailwind suivent ces jetons (`bg-fond`, `text-encre`, `font-titre`…). Les couleurs par
défaut de Tailwind sont désactivées : une couleur hors charte ne compile pas. Si vous changez les
couleurs des camps, vérifiez qu'elles restent distinguables par les personnes daltoniennes et
lisibles sur les deux fonds (sombre et papier).

## Animations

| Outil | Rôle |
|---|---|
| [GSAP](https://gsap.com) 3 (ScrollTrigger, SplitText) | apparitions, titres mot à mot, frise épinglée, compteurs |
| [Lenis](https://lenis.dev) | défilement doux (seul moteur de défilement, synchronisé avec ScrollTrigger) |
| WebGL2 (sans bibliothèque) | le champ de points du prologue (jusqu'à 100 000 points) et le drapeau qui ondule (tissu de 120 × 80 cases, éclairage calculé) |

Pas de bundler : GSAP et Lenis sont servis depuis `node_modules` sous `/vendor/…`
(`src/configure-app.ts`) et importés grâce à l'*import map* de `views/layouts/base.njk`.

Les gabarits déclarent les animations par attributs, sans JavaScript dans le HTML :
`data-titre-anime` (titre mot à mot), `data-revele` (apparition ; `="groupe"` : enfants l'un après
l'autre), `data-texte-eclaire` (texte qui s'éclaire à la lecture), `data-compteur` (nombre qui
défile), `data-barre` et `data-unites` (graphiques), `data-ecriture` (l'hébreu s'écrit de droite à
gauche), `data-parallaxe` (filigrane qui glisse plus lentement que la page). La liste complète est en tête de
`public/js/modules/mouvement.js`.

Garde-fous :

- **Animations réduites** (réglage du système) : ni défilement doux, ni frise épinglée, ni champ de
  points ; tout s'affiche directement dans son état final.
- **Sans WebGL2**, ou si le contexte graphique est perdu : le prologue reste une suite de textes,
  « Le même tissu » affiche un drapeau fixe (SVG) au-dessus de ses textes.
- **Scènes épinglées** (hémicycle, drapeau) : sans JavaScript, le graphique est complet dans le HTML
  et les étapes s'affichent à la suite.
- **Si le module d'animation ne charge pas** : une animation CSS de secours révèle le premier
  écran au bout de 2,5 s (`assets/styles/mouvement.css`).
- Les canvas WebGL ne calculent rien quand ils sont hors de l'écran ou que l'onglet est caché.
- Le grain de pellicule (`body::after` dans `base.css`) est une texture fixe.

### Performance (machines modestes)

- **Champ de points** : un point invisible est rejeté dès le vertex shader (sans cela, les
  62 600 points cachés sous les 400 de 1948 étaient dessinés en transparent : 17 images/s sur
  le premier écran d'une machine lente, contre ~60 maintenant). Seule la première formation est
  calculée au chargement. Si l'affichage descend sous ~35 images/s, le champ passe seul en
  qualité réduite (résolution 1×, foule immobile, redessinée seulement quand elle change).
- **Drapeau** : son contexte WebGL n'est créé qu'à l'approche de la scène.
- **Démarrage** : le premier écran est animé d'abord ; le reste se prépare par petites
  tranches qui laissent le navigateur respirer. Les grilles d'unités et les sièges de
  l'hémicycle s'animent en CSS (pas d'animation JavaScript par élément).
- Pas de flou d'arrière-plan (`backdrop-filter`) au-dessus des canvas : il serait recalculé à
  chaque image.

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
- **Lenteurs** : avec `?debug`, la console donne la durée de démarrage de chaque module ; dans
  DevTools › Performance, les mesures « interface › … » et « mouvement › … » apparaissent sur la
  piste *Timings*. Pour simuler une machine lente : DevTools › Performance › CPU : 4× slowdown.
- **Animations** : pour voir le site sans elles, activer « réduire les animations » dans le
  système, ou dans Chrome : DevTools › Rendering › *Emulate CSS prefers-reduced-motion*. Le
  champ de points journalise sa mise en pause et sa reprise avec `?debug`.
- **Requêtes** : chaque requête est journalisée dans le terminal avec son statut et sa durée.

Sans JavaScript, le site reste entièrement lisible : menu en ligne de liens, prologue en texte,
frise verticale, onglets dépliés, relations des cartes en liste, appels de note qui mènent à la
page des sources.
