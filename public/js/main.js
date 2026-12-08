/**
 * Point d'entrée du JavaScript du site (modules ES natifs, sans étape de build :
 * le code exécuté par le navigateur est exactement celui de ce dossier).
 *
 * Deux couches :
 * 1. l'interface (menu, bulles, onglets, cartes…) : modules légers, sans dépendance ;
 * 2. le mouvement (GSAP, Lenis, champ de points WebGL) : chargé ensuite, à part.
 *    S'il échoue, ou si l'utilisateur réduit les animations, le site reste complet.
 *
 * Chaque module ne fait rien si ses éléments sont absents de la page, et une erreur
 * dans un module n'empêche pas les autres de démarrer.
 *
 * Débogage : ajoutez ?debug à l'URL (ou localStorage.debug = '1') pour voir les
 * messages des modules dans la console.
 */
import { initBulles } from './modules/bulles.js';
import { initCartesActeurs } from './modules/carte-acteurs.js';
import { initEntete } from './modules/entete.js';
import { journal } from './modules/journal.js';
import { initMenu } from './modules/menu.js';
import { initOnglets } from './modules/onglets.js';
import { initProfils } from './modules/profils.js';
import { initSommaire } from './modules/sommaire.js';
import { initTheme } from './modules/theme.js';

const interface_ = {
  theme: initTheme,
  menu: initMenu,
  entete: initEntete,
  bulles: initBulles,
  onglets: initOnglets,
  profils: initProfils,
  cartesActeurs: initCartesActeurs,
  sommaire: initSommaire,
};

for (const [nom, init] of Object.entries(interface_)) {
  const debut = performance.now();
  try {
    init();
    const duree = performance.now() - debut;
    performance.measure?.(`interface › ${nom}`, { start: debut, duration: duree });
    journal('main', `module « ${nom} » prêt (${duree.toFixed(1)} ms)`);
  } catch (erreur) {
    console.error(`[site] le module « ${nom} » a échoué au démarrage`, erreur);
  }
}

import('./modules/mouvement.js')
  .then(({ initMouvement }) => initMouvement())
  .catch((erreur) => {
    // Le site reste lisible : les états cachés de mouvement.css se révèlent seuls (secours CSS).
    console.error('[site] animations indisponibles', erreur);
  });
