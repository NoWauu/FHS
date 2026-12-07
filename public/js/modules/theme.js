/**
 * Bouton « Mode lecture » : bascule entre le thème sombre et le thème « papier »
 * (couleurs définies dans assets/styles/theme.css). Le choix est mémorisé.
 */
import { journal } from './journal.js';

const CLE = 'theme';

export function initTheme() {
  const boutons = document.querySelectorAll('[data-bascule-theme]');
  if (boutons.length === 0) return;

  const appliquer = (theme) => {
    document.documentElement.dataset.theme = theme;
    for (const bouton of boutons) bouton.setAttribute('aria-pressed', String(theme === 'papier'));
    journal('theme', theme);
  };

  appliquer(document.documentElement.dataset.theme === 'papier' ? 'papier' : 'sombre');

  for (const bouton of boutons) {
    bouton.addEventListener('click', () => {
      const suivant = document.documentElement.dataset.theme === 'papier' ? 'sombre' : 'papier';
      appliquer(suivant);
      try {
        localStorage.setItem(CLE, suivant);
      } catch {
        /* navigation privée : le choix ne sera simplement pas mémorisé */
      }
    });
  }
}
