/**
 * Scène « Personne à 61 » : l'hémicycle de la Knesset (hemicycle.njk).
 *
 * Le SVG (calculé par src/site/hemicycle.ts) reste à l'écran pendant que les étapes
 * défilent. Chaque étape décrit ce qu'elle montre dans ses attributs :
 *   data-montre    blocs colorés (ids séparés par des espaces)
 *   data-souligne  bloc mis en évidence
 *   data-nombre, data-libelle  le compteur à côté de l'hémicycle
 * Sans JavaScript ou avec les animations réduites : SVG complet et textes à la suite.
 */
import { journal } from './journal.js';

export function initHemicycle({ gsap, ScrollTrigger }) {
  const scene = document.querySelector('[data-hemicycle]');
  if (!scene) return;
  const etapes = [...scene.querySelectorAll('[data-etape-knesset]')];
  const sieges = [...scene.querySelectorAll('.siege')];
  const legende = [...scene.querySelectorAll('.hemicycle__bloc')];
  const nombre = scene.querySelector('[data-hemicycle-nombre]');
  const libelle = scene.querySelector('[data-hemicycle-libelle]');
  const jauge = scene.querySelector('[data-hemicycle-jauge]');
  if (etapes.length === 0 || sieges.length === 0) return;

  scene.classList.add('hemicycle--anime');
  const total = sieges.length;
  const compte = { valeur: Number(etapes[0].dataset.nombre) };
  gsap.set(jauge, { scaleX: 0, transformOrigin: 'left center' });

  let courante = null;
  const appliquer = (etape) => {
    if (etape === courante) return;
    courante = etape;
    const montre = new Set(etape.dataset.montre.split(' ').filter(Boolean));
    const souligne = etape.dataset.souligne;
    for (const siege of sieges) {
      siege.classList.toggle('est-montre', montre.has(siege.dataset.bloc));
      siege.classList.toggle('est-souligne', siege.dataset.bloc === souligne);
    }
    for (const bloc of legende) {
      bloc.classList.toggle('est-montre', montre.has(bloc.dataset.bloc));
      bloc.classList.toggle('est-souligne', bloc.dataset.bloc === souligne);
    }
    const cible = Number(etape.dataset.nombre);
    gsap.to(compte, {
      valeur: cible,
      duration: 0.9,
      ease: 'power3.out',
      overwrite: true,
      onUpdate: () => (nombre.textContent = String(Math.round(compte.valeur))),
    });
    gsap.to(jauge, { scaleX: cible / total, duration: 1, ease: 'power3.inOut', overwrite: true });
    libelle.textContent = etape.dataset.libelle;
    journal('hemicycle', 'étape', etape.dataset.montre || '(seuil)');
  };

  // Entrée : les sièges apparaissent du centre vers les bords. Animation CSS (scenes.css),
  // décalée par --entree, calculé côté serveur : aucun calcul par siège ici.
  ScrollTrigger.create({
    trigger: scene,
    start: 'top 65%',
    once: true,
    onEnter: () => scene.classList.add('hemicycle--entree'),
  });

  for (const etape of etapes) {
    ScrollTrigger.create({
      trigger: etape,
      start: 'top 62%',
      end: 'bottom 62%',
      onToggle: (self) => self.isActive && appliquer(etape),
    });
  }
  appliquer(etapes[0]);
}
