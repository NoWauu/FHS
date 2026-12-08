/**
 * Scène « Le même tissu » : relie le drapeau WebGL (drapeau.js) au défilement.
 *
 * Chaque étape du gabarit (tissu.njk) porte sa vue dans data-vue :
 *   drapeau  : drapeau complet ;
 *   tallit   : l'étoile s'efface, il reste les bandes du châle de prière ;
 *   lectures : la caméra s'approche du tissu.
 * Après la dernière étape ([data-tissu-fin]), la caméra plonge dans le blanc et l'écran
 * prend la couleur du papier de la section suivante : le passage au monde de l'étude.
 *
 * Sans WebGL2 : on ne touche à rien (affiche fixe du drapeau et textes).
 */
import { Drapeau } from './drapeau.js';
import { journal } from './journal.js';

const VUES = {
  drapeau: { etoile: 1, approche: 0 },
  tallit: { etoile: 0, approche: 0.04 },
  lectures: { etoile: 0, approche: 0.14 },
};

export function initTissu({ gsap, ScrollTrigger }) {
  const scene = document.querySelector('[data-tissu]');
  const toile = scene?.querySelector('[data-tissu-toile]');
  if (!scene || !toile || !Drapeau.disponible()) return null;

  scene.classList.add('tissu--webgl');
  let drapeau;
  try {
    drapeau = new Drapeau(toile, {
      surPerte: () => {
        scene.classList.remove('tissu--webgl');
        ScrollTrigger.refresh();
      },
    });
  } catch (erreur) {
    console.warn('[tissu] drapeau indisponible', erreur);
    scene.classList.remove('tissu--webgl');
    return null;
  }

  // Le papier vers lequel on plonge : le fond de la section qui suit
  const lirePapier = () => {
    const suivante = scene.nextElementSibling ?? document.body;
    drapeau.definirPapier(getComputedStyle(suivante).getPropertyValue('--color-fond') || '#e8e5db');
  };
  lirePapier();
  document.addEventListener('theme:change', lirePapier);

  // --- État animé par le défilement -------------------------------------------
  const etapes = [...scene.querySelectorAll('[data-etape-tissu]')];
  const premiere = VUES[etapes[0]?.dataset.vue] ?? VUES.drapeau;
  const etat = { ...premiere, voile: 0 };

  let precedente = premiere;
  for (const etape of etapes.slice(1)) {
    const vue = VUES[etape.dataset.vue] ?? precedente;
    gsap.fromTo(
      etat,
      { ...precedente },
      {
        ...vue,
        ease: 'none',
        immediateRender: false,
        scrollTrigger: { trigger: etape, start: 'top 85%', end: 'top 25%', scrub: 0.8 },
      },
    );
    precedente = vue;
  }

  const fin = scene.querySelector('[data-tissu-fin]');
  if (fin) {
    const plongee = gsap.timeline({
      scrollTrigger: { trigger: fin, start: 'top bottom', end: 'bottom bottom', scrub: 0.6 },
    });
    plongee
      .fromTo(
        etat,
        { approche: precedente.approche },
        { approche: 1, ease: 'power2.in', duration: 1, immediateRender: false },
      )
      .fromTo(
        etat,
        { voile: 0 },
        { voile: 1, ease: 'power1.in', duration: 0.4, immediateRender: false },
        0.6,
      );
  }

  // --- Vent : une brise, qui forcit quand on fait défiler vite ------------------
  const declencheur = ScrollTrigger.create({
    trigger: scene,
    start: 'top bottom',
    end: 'bottom top',
  });
  let vent = 1;
  const pointeur = [0, 0];
  const parallaxe = [0, 0];

  // La vignette (CSS) s'efface avec le fondu vers le papier
  const decor = scene.querySelector('.tissu__decor');
  let voileAffiche = -1;

  const rendre = (temps) => {
    if (Math.abs(etat.voile - voileAffiche) > 0.005) {
      voileAffiche = etat.voile;
      decor.style.setProperty('--voile', voileAffiche.toFixed(3));
    }
    const rafale = Math.min(Math.abs(declencheur.getVelocity()) / 2500, 0.9);
    vent += (1 + rafale - vent) * 0.05;
    parallaxe[0] += (pointeur[0] - parallaxe[0]) * 0.05;
    parallaxe[1] += (pointeur[1] - parallaxe[1]) * 0.05;
    drapeau.rendre({
      temps,
      etoile: etat.etoile,
      approche: etat.approche,
      voile: etat.voile,
      vent,
      parallaxe,
    });
  };

  let actif = false;
  const activer = (oui) => {
    if (oui === actif) return;
    actif = oui;
    if (oui) gsap.ticker.add(rendre);
    else gsap.ticker.remove(rendre);
    journal('tissu', oui ? 'rendu actif' : 'rendu en pause');
  };
  ScrollTrigger.create({
    trigger: scene,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (self) => activer(self.isActive && !document.hidden),
  });
  document.addEventListener('visibilitychange', () => {
    activer(!document.hidden && ScrollTrigger.isInViewport(scene));
  });

  // Souris : la caméra suit un peu le regard (pas au toucher)
  const quandBouge = (event) => {
    if (event.pointerType !== 'mouse' || !actif) return;
    pointeur[0] = event.clientX / innerWidth - 0.5;
    pointeur[1] = 0.5 - event.clientY / innerHeight;
  };
  addEventListener('pointermove', quandBouge, { passive: true });

  let attente;
  const observateur = new ResizeObserver(() => {
    clearTimeout(attente);
    attente = setTimeout(() => drapeau.redimensionner(), 120);
  });
  observateur.observe(toile);

  journal('tissu', `${etapes.length} étapes`);
  return () => {
    activer(false);
    observateur.disconnect();
    removeEventListener('pointermove', quandBouge);
    document.removeEventListener('theme:change', lirePapier);
    drapeau.detruire();
  };
}
