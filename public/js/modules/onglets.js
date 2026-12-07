/**
 * Onglets accessibles (profils « Avoir 18 ans », époques des cartes d'acteurs).
 *
 * Structure attendue :
 *   [data-onglets]                  conteneur
 *     [data-onglets-liste] hidden   liste des onglets (affichée seulement si le JS tourne)
 *       [role=tab][aria-controls]   onglets
 *     [data-onglets-panneau]        panneaux
 *
 * Sans JavaScript, tous les panneaux restent visibles les uns sous les autres.
 * Émet « onglets:change » (detail.panneau) sur le conteneur à chaque changement.
 */
import { journal } from './journal.js';

export function initOnglets() {
  for (const conteneur of document.querySelectorAll('[data-onglets]')) {
    const liste = conteneur.querySelector('[data-onglets-liste]');
    if (!liste) continue;
    const onglets = [...liste.querySelectorAll('[role="tab"]')];
    const panneaux = [...conteneur.querySelectorAll('[data-onglets-panneau]')];

    const activer = (onglet, { focus = false } = {}) => {
      for (const o of onglets) {
        const actif = o === onglet;
        o.setAttribute('aria-selected', String(actif));
        o.tabIndex = actif ? 0 : -1;
      }
      const cible = onglet.getAttribute('aria-controls');
      let panneauActif = null;
      for (const panneau of panneaux) {
        panneau.hidden = panneau.id !== cible;
        if (!panneau.hidden) panneauActif = panneau;
      }
      if (focus) onglet.focus();
      conteneur.dispatchEvent(
        new CustomEvent('onglets:change', { detail: { panneau: panneauActif } }),
      );
      journal('onglets', 'panneau actif :', cible);
    };

    liste.hidden = false;
    activer(onglets.find((o) => o.getAttribute('aria-selected') === 'true') ?? onglets[0]);

    liste.addEventListener('click', (event) => {
      const onglet = event.target.closest('[role="tab"]');
      if (onglet) activer(onglet);
    });

    liste.addEventListener('keydown', (event) => {
      const index = onglets.indexOf(document.activeElement);
      if (index === -1) return;
      const suivant = onglets[(index + 1) % onglets.length];
      const precedent = onglets[(index - 1 + onglets.length) % onglets.length];
      const cibles = {
        ArrowRight: suivant,
        ArrowDown: suivant,
        ArrowLeft: precedent,
        ArrowUp: precedent,
        Home: onglets[0],
        End: onglets[onglets.length - 1],
      };
      const cible = cibles[event.key];
      if (!cible) return;
      event.preventDefault();
      activer(cible, { focus: true });
    });
  }
}
