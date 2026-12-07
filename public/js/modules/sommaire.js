/**
 * Sommaire des chapitres : met en évidence l'intertitre en cours de lecture,
 * c'est-à-dire le dernier intertitre passé au-dessus du premier tiers de l'écran.
 */
import { journal, parImage } from './journal.js';

const SEUIL = 0.33;

export function initSommaire() {
  const liens = [...document.querySelectorAll('[data-sommaire-lien]')];
  const paires = liens
    .map((lien) => ({ lien, titre: document.getElementById(lien.dataset.sommaireLien) }))
    .filter((p) => p.titre);
  if (paires.length === 0) return;

  let courant = null;
  const maj = parImage(() => {
    const limite = innerHeight * SEUIL;
    let actif = null;
    for (const p of paires) if (p.titre.getBoundingClientRect().top <= limite) actif = p;
    if (actif === courant) return;
    courant?.lien.classList.remove('est-actif');
    actif?.lien.classList.add('est-actif');
    courant = actif;
    journal('sommaire', actif?.titre.id ?? 'aucun');
  });

  addEventListener('scroll', maj, { passive: true });
  addEventListener('resize', maj);
  maj();
}
