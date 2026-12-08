/**
 * Prologue de l'accueil : relie le champ de points (champ-points.js) au défilement.
 *
 * Les formations sont lues dans les attributs data-* des étapes (prologue.njk) :
 * data-total, data-allumes, data-disposition, data-unite. L'étape de titre montre
 * la première formation. Quand une étape entre à l'écran, `scene` glisse de la
 * formation précédente à la sienne (ScrollTrigger, scrub).
 *
 * Sans WebGL2 : on ne touche à rien, les étapes restent de simples blocs de texte.
 */
import { ChampPoints } from './champ-points.js';
import { journal } from './journal.js';

const ECRAN_LARGE = matchMedia('(min-width: 64rem)');

/**
 * Zone de l'écran où se dessine la foule : à droite sur grand écran ; en haut sur mobile,
 * au-dessus du titre (`limite` : distance entre le haut de l'écran et le début du titre).
 */
function creerZone(limite) {
  return (largeur, hauteur) => {
    if (ECRAN_LARGE.matches) {
      return { x: largeur * 0.47, y: hauteur * 0.13, w: largeur * 0.49, h: hauteur * 0.72 };
    }
    const y = hauteur * 0.12;
    const h = Math.min(hauteur * 0.36, Math.max(hauteur * 0.2, limite() - y - 20));
    return { x: largeur * 0.05, y, w: largeur * 0.9, h };
  };
}

export function initPrologue({ gsap, ScrollTrigger }) {
  const prologue = document.querySelector('[data-prologue]');
  const toile = prologue?.querySelector('[data-prologue-toile]');
  if (!prologue || !toile || !ChampPoints.disponible()) return null;

  const etapes = [...prologue.querySelectorAll('[data-etape-prologue]')];
  const scenes = etapes
    .filter((e) => e.dataset.total)
    .map((e) => ({
      total: Number(e.dataset.total),
      allumes: Number(e.dataset.allumes),
      disposition: e.dataset.disposition,
      unite: e.dataset.unite,
    }));
  if (scenes.length === 0) return null;

  // La toile doit être visible (et mesurable) avant de créer le champ
  prologue.classList.add('prologue--webgl');

  const titre = prologue.querySelector('.prologue__ouverture');
  const limite = () =>
    titre
      ? titre.getBoundingClientRect().top - etapes[0].getBoundingClientRect().top
      : innerHeight * 0.5;

  let champ;
  try {
    champ = new ChampPoints(toile, {
      formations: scenes,
      zone: creerZone(limite),
      surPerte: () => {
        // Contexte WebGL perdu (pilote graphique, onglet en veille…) : retour au texte seul
        prologue.classList.remove('prologue--webgl');
        ScrollTrigger.refresh();
      },
    });
  } catch (erreur) {
    console.warn('[prologue] champ de points indisponible', erreur);
    prologue.classList.remove('prologue--webgl');
    return null;
  }

  const lireCouleurs = () => {
    const style = getComputedStyle(document.documentElement);
    const papier = document.documentElement.dataset.theme === 'papier';
    champ.definirCouleurs({
      eteint: style.getPropertyValue('--color-encre-douce'),
      allume: style.getPropertyValue('--color-accent'),
      alphaEteint: papier ? 0.5 : 0.42,
    });
  };
  lireCouleurs();
  document.addEventListener('theme:change', lireCouleurs);

  // --- Compteur affiché en bas de l'écran (l'unité est dans le texte de chaque étape) -----------------------------------
  const compte = prologue.querySelector('[data-prologue-compte]');
  const format = new Intl.NumberFormat('fr-FR');
  let dernierCompte = -1;
  const majCompteur = (scene) => {
    const de = Math.floor(scene);
    const vers = Math.min(de + 1, scenes.length - 1);
    const t = scene - de;
    const valeur = Math.round(scenes[de].total + (scenes[vers].total - scenes[de].total) * t);
    if (valeur !== dernierCompte) {
      compte.textContent = format.format(valeur);
      dernierCompte = valeur;
    }
  };

  // --- État animé : scène courante et apparition initiale ---------------------
  const etat = { scene: 0, intro: 0 };
  gsap.to(etat, { intro: 1, duration: 2.6, ease: 'power2.inOut', delay: 0.15 });

  let precedente = 0;
  for (const etape of etapes) {
    const cible = Number(etape.dataset.scene);
    if (cible === precedente) continue;
    gsap.fromTo(
      etat,
      { scene: precedente },
      {
        scene: cible,
        ease: 'none',
        immediateRender: false,
        scrollTrigger: { trigger: etape, start: 'top 90%', end: 'top 20%', scrub: 0.8 },
      },
    );
    precedente = cible;
  }

  // --- Boucle de rendu : seulement quand le prologue est visible -------------
  // Machine lente : si, une fois l'apparition finie, la médiane des images dépasse 28 ms
  // (moins de ~35 images/s), le champ passe en qualité réduite (voir champ-points.js).
  const durees = new Float32Array(60);
  let nDurees = 0;
  const surveiller = (dureeImage) => {
    if (etat.intro < 1 || nDurees < 0) return;
    durees[nDurees++] = dureeImage;
    if (nDurees < durees.length) return;
    const mediane = [...durees].sort((a, b) => a - b)[durees.length >> 1];
    nDurees = 0;
    if (mediane > 28 && champ.reduireQualite()) {
      journal('prologue', `machine lente (${mediane.toFixed(0)} ms par image) : qualité réduite`);
    } else if (mediane <= 28) {
      nDurees = -1; // tout va bien : on arrête de surveiller
    }
  };

  const rendre = (temps, dureeImage) => {
    champ.rendre({ scene: etat.scene, intro: etat.intro, temps });
    majCompteur(etat.scene);
    surveiller(dureeImage);
  };
  let actif = false;
  const activer = (oui) => {
    if (oui === actif) return;
    actif = oui;
    if (oui) gsap.ticker.add(rendre);
    else gsap.ticker.remove(rendre);
    journal('prologue', oui ? 'rendu actif' : 'rendu en pause');
  };
  ScrollTrigger.create({
    trigger: prologue,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => activer(self.isActive && !document.hidden),
  });
  document.addEventListener('visibilitychange', () => {
    activer(!document.hidden && ScrollTrigger.isInViewport(prologue));
  });

  // --- Pointeur (souris uniquement : au toucher, on fait défiler) -------------
  const quandBouge = (event) => {
    if (event.pointerType !== 'mouse' || !actif) return;
    const r = toile.getBoundingClientRect();
    champ.definirPointeur(event.clientX - r.left, event.clientY - r.top);
  };
  const quandSort = () => champ.definirPointeur(null);
  addEventListener('pointermove', quandBouge, { passive: true });
  document.documentElement.addEventListener('pointerleave', quandSort);
  addEventListener('blur', quandSort);

  // --- Taille ----------------------------------------------------------------
  let attente;
  // (le premier appel, à l'observation, ne recalcule rien : la taille n'a pas changé)
  const observateur = new ResizeObserver(() => {
    clearTimeout(attente);
    attente = setTimeout(() => champ.redimensionner(), 120);
  });
  observateur.observe(toile);

  journal('prologue', `${scenes.length} formations, ${champ.n} points`);

  return () => {
    activer(false);
    observateur.disconnect();
    removeEventListener('pointermove', quandBouge);
    removeEventListener('blur', quandSort);
    document.removeEventListener('theme:change', lireCouleurs);
    champ.detruire();
  };
}
