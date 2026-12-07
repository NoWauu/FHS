/**
 * Frise : l'étape au centre de l'écran devient active, et le bandeau rouge
 * affiche son année et son acte.
 */
import { journal } from './journal.js';

export function initFrise() {
  const frise = document.querySelector('.frise');
  const annee = document.querySelector('[data-frise-annee]');
  const acte = document.querySelector('[data-frise-acte]');
  const etapes = [...document.querySelectorAll('[data-etape]')];
  if (!frise || !annee || etapes.length === 0) return;

  frise.dataset.js = '';
  let courante = null;

  const activer = (etape) => {
    if (etape === courante) return;
    courante?.classList.remove('est-active');
    etape.classList.add('est-active');
    courante = etape;

    if (annee.textContent !== etape.dataset.annee) {
      annee.textContent = etape.dataset.annee;
      annee.classList.remove('est-change');
      void annee.offsetWidth; // relance l'animation
      annee.classList.add('est-change');
    }
    if (acte) acte.textContent = etape.dataset.acte;
    journal('frise', 'étape :', etape.id);
  };

  const observateur = new IntersectionObserver(
    (entrees) => {
      for (const entree of entrees) if (entree.isIntersecting) activer(entree.target);
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  for (const etape of etapes) observateur.observe(etape);
  activer(etapes[0]);
}
