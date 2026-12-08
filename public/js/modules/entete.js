/**
 * En-tête : barre de progression de lecture, nom de la section visible,
 * et fond transparent tant que l'on est sur le titre du prologue.
 */
import { journal, parImage } from './journal.js';

export function initEntete() {
  const entete = document.querySelector('[data-entete]');
  const barre = document.querySelector('[data-progression]');
  const prologue = document.querySelector('[data-prologue]');

  const majDefilement = parImage(() => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const part = max > 0 ? Math.min(1, scrollY / max) : 0;
    barre?.style.setProperty('--progression', part.toFixed(4));
    if (entete && prologue)
      entete.classList.toggle('entete--transparent', scrollY < innerHeight * 0.5);
  });
  addEventListener('scroll', majDefilement, { passive: true });
  addEventListener('resize', majDefilement);
  majDefilement();

  // Section visible : lien actif du menu, et nom affiché dans l'en-tête
  const liens = [...document.querySelectorAll('[data-nav-lien]')];
  const libelle = document.querySelector('[data-entete-section]');
  const sections = liens
    .map((lien) => document.getElementById(lien.dataset.navLien))
    .filter(Boolean);
  if (sections.length === 0) return;

  const marquer = (id) => {
    for (const lien of liens) {
      const actif = lien.dataset.navLien === id;
      lien.classList.toggle('est-actif', actif);
      if (actif) {
        lien.setAttribute('aria-current', 'location');
        if (libelle)
          libelle.textContent =
            lien.querySelector('.menu__libelle')?.textContent ?? lien.textContent;
      } else {
        lien.removeAttribute('aria-current');
      }
    }
    if (!id && libelle) libelle.textContent = '';
  };

  const observateur = new IntersectionObserver(
    (entrees) => {
      for (const entree of entrees) {
        if (!entree.isIntersecting) continue;
        marquer(entree.target.id);
        journal('entete', 'section visible :', entree.target.id);
      }
    },
    { rootMargin: '-40% 0px -55% 0px' },
  );
  for (const section of sections) observateur.observe(section);

  // Revenu au-dessus de la première section (prologue) : plus de section en cours
  const majHaut = parImage(() => {
    if (sections[0].getBoundingClientRect().top > innerHeight * 0.45) marquer(null);
  });
  addEventListener('scroll', majHaut, { passive: true });
}
