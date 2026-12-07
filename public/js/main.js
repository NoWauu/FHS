/**
 * Point d'entrée du JavaScript du site (modules ES natifs, sans étape de build :
 * le code exécuté par le navigateur est exactement celui de ce dossier).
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
import { initFrise } from './modules/frise.js';
import { journal } from './modules/journal.js';
import { initOnglets } from './modules/onglets.js';
import { initSommaire } from './modules/sommaire.js';
import { initTheme } from './modules/theme.js';

const modules = {
  theme: initTheme,
  entete: initEntete,
  bulles: initBulles,
  onglets: initOnglets,
  frise: initFrise,
  cartesActeurs: initCartesActeurs,
  sommaire: initSommaire,
};

for (const [nom, init] of Object.entries(modules)) {
  try {
    init();
    journal('main', `module « ${nom} » prêt`);
  } catch (erreur) {
    console.error(`[site] le module « ${nom} » a échoué au démarrage`, erreur);
  }
}
