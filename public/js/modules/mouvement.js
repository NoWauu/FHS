/**
 * Mouvement : GSAP (animations, ScrollTrigger, SplitText) et Lenis (défilement doux).
 *
 * Chargé à part par main.js. Si l'utilisateur a demandé moins d'animations
 * (prefers-reduced-motion), rien n'est initialisé : ni défilement doux, ni
 * apparitions, ni frise épinglée, ni champ de points ; la page s'affiche
 * directement dans son état final.
 *
 * Vocabulaire des attributs (posés dans les gabarits views/) :
 *   data-titre-intro      titre du premier écran : mots qui montent au chargement
 *   .intro                éléments du premier écran : apparaissent après le titre
 *   data-titre-anime      titre de section : mots qui montent à l'arrivée à l'écran
 *   data-revele           élément qui apparaît ; ="groupe" : ses enfants, l'un après l'autre
 *   data-texte-eclaire    texte qui s'éclaire mot à mot au défilement ; ="bloc" : paragraphe par paragraphe
 *   data-compteur         nombres qui défilent jusqu'à leur valeur
 *   data-barre, data-unites  graphiques qui se construisent
 *   data-ecriture         texte hébreu qui s'écrit de droite à gauche
 *   data-parallaxe="-20"  élément décoratif qui glisse plus lentement que la page (en % de sa hauteur)
 *
 * Scènes (un module chacune) : prologue.js (champ de points), hemicycle.js (Knesset),
 * tissu.js (drapeau WebGL), frise.js (frise horizontale).
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { SplitText } from 'gsap/SplitText.js';
import Lenis from 'lenis';
import { definirMoteur } from './defilement.js';
import { initFrise } from './frise.js';
import { initHemicycle } from './hemicycle.js';
import { journal } from './journal.js';
import { initPrologue } from './prologue.js';
import { initTissu } from './tissu.js';

const reduit = matchMedia('(prefers-reduced-motion: reduce)');
const DEPART = 'top 86%';

export async function initMouvement() {
  if (reduit.matches) {
    journal('mouvement', 'animations réduites : état final affiché directement');
    return;
  }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ ease: 'power3.out', duration: 0.9 });
  const lenis = initLenis();

  // Les mots ne se découpent bien qu'une fois les polices chargées (largeurs exactes)
  await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);

  document.documentElement.classList.add('intro-geree');

  // Le premier écran d'abord (champ de points, titre) ; le reste ensuite, par petites
  // tranches qui rendent la main au navigateur entre elles : sur une machine modeste, la
  // page reste fluide au lieu de se figer le temps de tout préparer.
  // Ordre de création = ordre dans la page : la frise épinglée avant ce qui la suit.
  lancer('prologue', () => initPrologue({ gsap, ScrollTrigger }));
  lancer('intro', intro);
  const suite = [
    ['hémicycle', () => initHemicycle({ gsap, ScrollTrigger })],
    ['tissu', () => initTissu({ gsap, ScrollTrigger })],
    ['frise', () => initFrise({ gsap, ScrollTrigger })],
    ['titres', titres],
    ['apparitions', apparitions],
    ['textes éclairés', textesEclaires],
    ['compteurs', compteurs],
    ['graphiques', graphiques],
    ['écriture', ecriture],
    ['parallaxe', parallaxe],
  ];
  for (const [nom, fn] of suite) {
    await rendreLaMain();
    lancer(nom, fn);
  }

  await rendreLaMain();
  lancer('mesure des déclencheurs', () => {
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  });
  // Les images et polices tardives changent les hauteurs : on remesure
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

  // Si l'utilisateur active « réduire les animations » en cours de route : on arrête tout
  reduit.addEventListener('change', (event) => {
    if (!event.matches) return;
    lenis?.destroy();
    definirMoteur(null);
    ScrollTrigger.getAll().forEach((st) => st.kill());
    gsap.globalTimeline.clear();
    location.reload();
  });

  journal('mouvement', `${ScrollTrigger.getAll().length} déclencheurs de défilement`);
}

/**
 * Démarre une partie du mouvement. Sa durée est mesurée : elle s'affiche avec ?debug et
 * dans l'onglet Performance des DevTools (mesures « mouvement › nom »).
 */
/** Laisse le navigateur traiter clics, défilement et affichage avant de continuer. */
function rendreLaMain() {
  if (globalThis.scheduler?.yield) return globalThis.scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function lancer(nom, fn) {
  const debut = performance.now();
  try {
    fn();
  } catch (erreur) {
    console.error(`[mouvement] « ${nom} » a échoué`, erreur);
  }
  const duree = performance.now() - debut;
  performance.measure?.(`mouvement › ${nom}`, { start: debut, duration: duree });
  journal('mouvement', `${nom} : ${duree.toFixed(1)} ms`);
}

/** Lenis, seul moteur de défilement doux, branché sur le ticker de GSAP et sur ScrollTrigger. */
function initLenis() {
  try {
    const lenis = new Lenis({ autoRaf: false, anchors: { offset: -72 }, lerp: 0.11 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((temps) => lenis.raf(temps * 1000));
    gsap.ticker.lagSmoothing(0);
    definirMoteur(lenis);
    return lenis;
  } catch (erreur) {
    console.warn('[mouvement] Lenis indisponible, défilement natif', erreur);
    return null;
  }
}

/** Mots qui montent depuis un masque. Le titre garde son texte complet pour les lecteurs d'écran. */
function decouperMots(element) {
  return SplitText.create(element, {
    type: 'words',
    mask: 'words',
    aria: 'auto',
    wordsClass: 'mot',
  });
}

function intro() {
  const titre = document.querySelector('[data-titre-intro]');
  const elements = gsap.utils.toArray('.intro');
  const tl = gsap.timeline({ delay: 0.1 });
  if (titre) {
    const { words } = decouperMots(titre);
    gsap.set(titre, { opacity: 1 });
    tl.from(words, { yPercent: 115, duration: 1.2, stagger: 0.07, ease: 'power4.out' });
  }
  if (elements.length) {
    tl.fromTo(
      elements,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.9, stagger: 0.1, clearProps: 'transform' },
      titre ? '-=0.75' : 0,
    );
  }
}

function titres() {
  for (const titre of gsap.utils.toArray('[data-titre-anime]')) {
    const { words } = decouperMots(titre);
    gsap.from(words, {
      yPercent: 115,
      duration: 1.1,
      stagger: 0.055,
      ease: 'power4.out',
      scrollTrigger: { trigger: titre, start: DEPART, once: true },
    });
  }
}

function apparitions() {
  for (const element of gsap.utils.toArray('[data-revele]')) {
    const groupe = element.dataset.revele === 'groupe';
    gsap.from(groupe ? element.children : element, {
      autoAlpha: 0,
      y: 32,
      duration: 1,
      stagger: 0.09,
      clearProps: 'transform',
      scrollTrigger: { trigger: element, start: DEPART, once: true },
    });
  }
}

/**
 * Texte qui s'éclaire au fil de la lecture. Les textes contenant des liens (appels de
 * note, lexique) ne sont jamais découpés en mots : on éclaire alors paragraphe par paragraphe.
 */
function textesEclaires() {
  for (const element of gsap.utils.toArray('[data-texte-eclaire]')) {
    const parBloc = element.dataset.texteEclaire === 'bloc' || element.querySelector('a');
    const cibles = parBloc
      ? element.children
      : SplitText.create(element, { type: 'words', aria: 'auto' }).words;
    gsap.fromTo(
      cibles,
      { opacity: 0.14 },
      {
        opacity: 1,
        ease: 'none',
        stagger: 0.12,
        scrollTrigger: { trigger: element, start: 'top 82%', end: 'bottom 48%', scrub: true },
      },
    );
  }
}

/** Nombres qui défilent jusqu'à leur valeur, en gardant le format du texte (« 9 à 14 Md ₪ »). */
const MOTIF_NOMBRE = /\d+(?:[\s  ]\d{3})*(?:,\d+)?/g;
function compteurs() {
  const format = (valeur, decimales) =>
    valeur.toLocaleString('fr-FR', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    });

  for (const element of gsap.utils.toArray('[data-compteur]')) {
    const modele = element.textContent;
    const nombres = [...modele.matchAll(MOTIF_NOMBRE)].map(([texte]) => ({
      valeur: Number.parseFloat(texte.replace(/[\s  ]/g, '').replace(',', '.')),
      decimales: (texte.split(',')[1] ?? '').length,
    }));
    if (nombres.length === 0) continue;

    const etat = { t: 0 };
    const afficher = () => {
      let i = 0;
      element.textContent = modele.replace(MOTIF_NOMBRE, () => {
        const n = nombres[i++];
        return format(n.valeur * etat.t, n.decimales);
      });
    };
    // Sous l'écran au chargement : on part de zéro ; déjà visible : on ne touche à rien
    if (element.getBoundingClientRect().top < innerHeight) continue;
    afficher();
    gsap.to(etat, {
      t: 1,
      duration: 1.8,
      ease: 'power2.out',
      onUpdate: afficher,
      onComplete: () => (element.textContent = modele),
      scrollTrigger: { trigger: element, start: 'top 90%', once: true },
    });
  }
}

function graphiques() {
  for (const piste of gsap.utils.toArray('[data-barre]')) {
    gsap.from(piste.querySelector('.barre__remplissage'), {
      scaleX: 0,
      duration: 1.4,
      ease: 'power3.inOut',
      scrollTrigger: { trigger: piste, start: 'top 90%', once: true },
    });
  }
  // Grilles d'unités (jusqu'à 630 carrés) : la grille se dévoile ligne après ligne, par un
  // balayage CSS (mouvement.css). Animer chaque carré avec GSAP bloquait la page 2 s sur une
  // machine modeste.
  for (const grille of gsap.utils.toArray('[data-unites]')) {
    grille.classList.add('unites--anime');
    ScrollTrigger.create({
      trigger: grille,
      start: 'top 85%',
      once: true,
      onEnter: () => grille.classList.add('est-visible'),
    });
  }
}

/** L'hébreu s'écrit de droite à gauche : le mot se dévoile dans ce sens. */
function ecriture() {
  for (const element of gsap.utils.toArray('[data-ecriture]')) {
    gsap.fromTo(
      element,
      { clipPath: 'inset(0% 0% 0% 100%)' },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: 1.6,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: element, start: 'top 85%', once: true },
      },
    );
  }
}

function parallaxe() {
  for (const element of gsap.utils.toArray('[data-parallaxe]')) {
    const amplitude = Number(element.dataset.parallaxe) || -20;
    gsap.fromTo(
      element,
      { yPercent: -amplitude / 2 },
      {
        yPercent: amplitude / 2,
        ease: 'none',
        scrollTrigger: {
          trigger: element.parentElement,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      },
    );
  }
}
