/**
 * Frise 1948-2026.
 * Grand écran (et animations permises) : la section est épinglée et la piste défile à
 * l'horizontale ; l'étape qui passe au centre devient active, le compteur d'années
 * tourne jusqu'à son année. Ailleurs : la liste verticale du HTML, sans rien changer.
 */
import { journal } from './journal.js';

export function initFrise({ gsap, ScrollTrigger }) {
  const frise = document.querySelector('[data-frise]');
  const fenetre = frise?.querySelector('[data-frise-fenetre]');
  const piste = frise?.querySelector('[data-frise-piste]');
  if (!frise || !fenetre || !piste) return;

  const anneeEl = frise.querySelector('[data-frise-annee]');
  const acteEl = frise.querySelector('[data-frise-acte]');
  const barre = frise.querySelector('[data-frise-progression]');
  const etapes = [...frise.querySelectorAll('[data-etape]')];
  const odometre = creerOdometre(anneeEl, gsap);

  const mm = gsap.matchMedia();
  mm.add('(min-width: 64rem) and (prefers-reduced-motion: no-preference)', () => {
    frise.classList.add('frise--horizontale');
    const distance = () => Math.max(0, piste.scrollWidth - fenetre.clientWidth);

    let courante = null;
    const activer = (etape) => {
      if (etape === courante) return;
      courante?.classList.remove('est-active');
      etape.classList.add('est-active', 'est-tamponnee');
      courante = etape;
      odometre.afficher(etape.dataset.annee);
      if (acteEl) acteEl.textContent = etape.dataset.acte;
      journal('frise', 'étape :', etape.id);
    };

    const defilement = gsap.to(piste, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: fenetre,
        pin: true,
        start: 'top top',
        end: () => `+=${distance()}`,
        scrub: 0.7,
        invalidateOnRefresh: true,
        onUpdate: (self) => barre?.style.setProperty('--progression', self.progress.toFixed(4)),
      },
    });

    for (const etape of etapes) {
      ScrollTrigger.create({
        trigger: etape,
        containerAnimation: defilement,
        start: 'left 62%',
        end: 'right 38%',
        onToggle: (self) => self.isActive && activer(etape),
      });
    }
    activer(etapes[0]);

    return () => {
      frise.classList.remove('frise--horizontale');
      for (const etape of etapes) etape.classList.remove('est-active', 'est-tamponnee');
      gsap.set(piste, { clearProps: 'transform' });
    };
  });
}

/**
 * Compteur mécanique : chaque chiffre est une roue 0-9 qui tourne jusqu'à sa valeur.
 * Le texte d'origine reste la valeur affichée sans JavaScript.
 */
function creerOdometre(element, gsap) {
  if (!element) return { afficher() {} };
  let roues = [];
  let valeurCourante = '';
  // Largeur de chaque chiffre dans la police du compteur : la roue épouse le chiffre
  // affiché (sinon un « 1 », étroit, laisse un trou : « 1 958 »)
  let largeurs = null;
  const mesurer = () => {
    const sonde = document.createElement('span');
    sonde.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
    element.append(sonde);
    largeurs = Array.from({ length: 10 }, (_, chiffre) => {
      sonde.textContent = String(chiffre);
      return sonde.getBoundingClientRect().width;
    });
    sonde.remove();
  };

  const construire = (valeur) => {
    element.replaceChildren();
    roues = [...valeur].map((caractere) => {
      const roue = document.createElement('span');
      roue.className = 'odometre__roue';
      if (!/\d/.test(caractere)) {
        roue.textContent = caractere;
        element.append(roue);
        return null;
      }
      const bande = document.createElement('span');
      bande.className = 'odometre__bande';
      for (let chiffre = 0; chiffre <= 9; chiffre++) {
        const s = document.createElement('span');
        s.textContent = String(chiffre);
        bande.append(s);
      }
      roue.append(bande);
      element.append(roue);
      return bande;
    });
    element.classList.add('odometre');
  };

  return {
    afficher(valeur) {
      if (valeur === valeurCourante) return;
      if (!largeurs) mesurer();
      if (valeur.length !== valeurCourante.length) construire(valeur);
      [...valeur].forEach((caractere, i) => {
        const bande = roues[i];
        if (!bande) return;
        const reglage = { duration: 0.9, ease: 'power3.inOut', delay: i * 0.05, overwrite: true };
        gsap.to(bande, { yPercent: -10 * Number(caractere), ...reglage });
        gsap.to(bande.parentElement, { width: largeurs[Number(caractere)], ...reglage });
      });
      valeurCourante = valeur;
    },
  };
}
