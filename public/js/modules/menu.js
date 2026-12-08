/**
 * Menu plein écran « Sommaire ».
 * Ouvert : le reste de la page devient inerte (ni clic ni tabulation), Échap ferme,
 * le focus revient au bouton. Les liens vers une section de la page courante
 * ferment le menu puis défilent jusqu'à la section.
 */
import { arreterDefilement, defilerVers } from './defilement.js';
import { journal } from './journal.js';

export function initMenu() {
  const bouton = document.querySelector('[data-menu-bouton]');
  const menu = document.querySelector('[data-menu]');
  if (!bouton || !menu) return;
  const arrierePlan = [document.querySelector('main'), document.querySelector('footer')].filter(
    Boolean,
  );
  menu.setAttribute('data-lenis-prevent', '');

  const basculer = (ouvert, { rendreFocus = true } = {}) => {
    menu.classList.toggle('est-ouvert', ouvert);
    bouton.setAttribute('aria-expanded', String(ouvert));
    for (const el of arrierePlan) el.inert = ouvert;
    document.documentElement.classList.toggle('menu-ouvert', ouvert);
    arreterDefilement(ouvert);
    if (ouvert) menu.querySelector('a')?.focus({ preventScroll: true });
    else if (rendreFocus) bouton.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('menu:change', { detail: { ouvert } }));
    journal('menu', ouvert ? 'ouvert' : 'fermé');
  };

  bouton.addEventListener('click', () => basculer(!menu.classList.contains('est-ouvert')));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('est-ouvert')) basculer(false);
  });

  menu.addEventListener('click', (event) => {
    const lien = event.target.closest('a[href]');
    if (!lien) return;
    const url = new URL(lien.href, location.href);
    const memePage = url.pathname === location.pathname && url.hash;
    if (!memePage) {
      basculer(false, { rendreFocus: false });
      return;
    }
    event.preventDefault();
    basculer(false, { rendreFocus: false });
    history.pushState(null, '', url.hash);
    // Laisse le menu commencer à se refermer avant de défiler
    requestAnimationFrame(() => defilerVers(url.hash));
  });
}
