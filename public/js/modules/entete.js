/**
 * En-tête : barre de progression de lecture et lien du menu correspondant
 * à la section visible.
 */
import { journal, parImage } from './journal.js';

export function initEntete() {
  const barre = document.querySelector('[data-progression]');
  if (barre) {
    const majProgression = parImage(() => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const part = max > 0 ? Math.min(1, scrollY / max) : 0;
      barre.style.setProperty('--progression', part.toFixed(4));
    });
    addEventListener('scroll', majProgression, { passive: true });
    addEventListener('resize', majProgression);
    majProgression();
  }

  const liens = [...document.querySelectorAll('[data-nav-lien]')];
  const sections = liens
    .map((lien) => document.getElementById(lien.dataset.navLien))
    .filter(Boolean);
  if (sections.length === 0) return;

  const observateur = new IntersectionObserver(
    (entrees) => {
      for (const entree of entrees) {
        if (!entree.isIntersecting) continue;
        const id = entree.target.id;
        for (const lien of liens) {
          const actif = lien.dataset.navLien === id;
          lien.classList.toggle('est-actif', actif);
          if (actif) lien.setAttribute('aria-current', 'location');
          else lien.removeAttribute('aria-current');
        }
        journal('entete', 'section visible :', id);
      }
    },
    { rootMargin: '-40% 0px -55% 0px' },
  );
  for (const section of sections) observateur.observe(section);
}
