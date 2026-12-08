/**
 * Géométrie de l'hémicycle de la Knesset (scène « Personne à 61 »).
 *
 * Calculée côté serveur : le graphique est un SVG complet dans le HTML, lisible sans
 * JavaScript ; public/js/modules/hemicycle.js ne fait que l'animer.
 *
 * Méthode classique des diagrammes parlementaires : les sièges sont posés sur des arcs
 * concentriques (plus de sièges sur les arcs extérieurs), puis triés par angle, de gauche
 * à droite, et attribués aux blocs dans l'ordre : chaque bloc forme un secteur.
 */

export interface BlocEntree {
  id: string;
  nom: string;
  sieges: number;
  couleur: string;
}

export interface Siege {
  x: string;
  y: string;
  bloc: string;
  couleur: string;
  /** Rang du siège dans son bloc (décale la coloration des sièges d'un bloc). */
  rang: number;
  /** Distance au siège central (décale l'apparition : du centre vers les bords). */
  entree: number;
}

export interface Hemicycle {
  viewBox: string;
  rayon: string;
  sieges: Siege[];
}

const RAYON_INTERIEUR = 0.38;

export function disposerHemicycle(blocs: readonly BlocEntree[], total: number): Hemicycle {
  const rangees = Math.max(1, Math.ceil(Math.sqrt(total / 4)));
  const rayons = Array.from({ length: rangees }, (_, i) =>
    rangees === 1 ? 1 : RAYON_INTERIEUR + ((1 - RAYON_INTERIEUR) * i) / (rangees - 1),
  );

  // Sièges par rangée, proportionnels au rayon ; le reste va aux plus grandes parts décimales
  const sommeRayons = rayons.reduce((a, b) => a + b, 0);
  const parts = rayons.map((r) => (total * r) / sommeRayons);
  const parRangee = parts.map(Math.floor);
  let reste = total - parRangee.reduce((a, b) => a + b, 0);
  const ordre = parts.map((p, i) => ({ i, f: p - Math.floor(p) })).sort((a, b) => b.f - a.f);
  for (let k = 0; reste > 0; k = (k + 1) % ordre.length, reste--) parRangee[ordre[k].i]++;

  const places: { angle: number; r: number }[] = [];
  rayons.forEach((r, i) => {
    const n = parRangee[i];
    for (let j = 0; j < n; j++) {
      places.push({ angle: n === 1 ? Math.PI / 2 : Math.PI - (j * Math.PI) / (n - 1), r });
    }
  });
  // De gauche (angle π) à droite (angle 0) ; à angle égal, de l'intérieur vers l'extérieur
  places.sort((a, b) => b.angle - a.angle || a.r - b.r);

  const sieges: Siege[] = [];
  let k = 0;
  for (const bloc of blocs) {
    for (let rang = 0; rang < bloc.sieges; rang++, k++) {
      const { angle, r } = places[k];
      sieges.push({
        x: (r * Math.cos(angle)).toFixed(4),
        y: (-r * Math.sin(angle)).toFixed(4),
        bloc: bloc.id,
        couleur: bloc.couleur,
        rang,
        entree: Math.round(Math.abs(k - (total - 1) / 2)),
      });
    }
  }

  const ecart = rangees === 1 ? 0.2 : (1 - RAYON_INTERIEUR) / (rangees - 1);
  const rayon = Math.min(
    ecart * 0.38,
    ((Math.PI * RAYON_INTERIEUR) / Math.max(1, parRangee[0] - 1)) * 0.4,
  );
  const marge = rayon * 1.6;
  return {
    viewBox: `${(-1 - marge).toFixed(3)} ${(-1 - marge).toFixed(3)} ${(2 + 2 * marge).toFixed(3)} ${(1 + 2 * marge).toFixed(3)}`,
    rayon: rayon.toFixed(4),
    sieges,
  };
}
