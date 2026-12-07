/**
 * Défilement vers une ancre, partagé par tous les modules.
 * Quand le défilement doux (Lenis) est actif, mouvement.js l'enregistre ici ;
 * sinon on utilise le défilement natif du navigateur.
 */
const DECALAGE_ENTETE = 72;
let moteur = null;

export function definirMoteur(lenis) {
  moteur = lenis;
}

export function arreterDefilement(arret) {
  if (!moteur) return;
  if (arret) moteur.stop();
  else moteur.start();
}

export function defilerVers(cible) {
  const element = typeof cible === 'string' ? document.querySelector(cible) : cible;
  if (!element) return;
  if (moteur) {
    moteur.scrollTo(element, { offset: -DECALAGE_ENTETE, force: true });
  } else {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
