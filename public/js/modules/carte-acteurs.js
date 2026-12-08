/**
 * Cartes des acteurs : sélection d'un acteur, filtrage de ses relations
 * et tracé des liens en SVG (écrans larges uniquement).
 *
 * Toutes les données sont lues dans le HTML rendu par le serveur :
 *   - cartes  : [data-acteur="id"] (position via les variables CSS --col, --ligne)
 *   - liens   : <li data-de data-vers data-type data-pointille> de la liste des relations
 * Le HTML reste donc la seule source de vérité, et il est lisible sans JavaScript.
 */
import { journal, parImage } from './journal.js';

const SVG = 'http://www.w3.org/2000/svg';
const ECRAN_LARGE = matchMedia('(min-width: 64rem)');
const ECART_COUDE = 10; // écart entre deux segments verticaux parallèles (px)

export function initCartesActeurs() {
  for (const carte of document.querySelectorAll('[data-carte]')) initCarte(carte);
}

function initCarte(carte) {
  const plan = carte.querySelector('[data-carte-plan]');
  const svg = carte.querySelector('[data-carte-liens]');
  const invite = carte.querySelector('[data-relations-invite]');
  const titre = carte.querySelector('[data-relations-titre]');
  const cartes = new Map(
    [...carte.querySelectorAll('[data-acteur]')].map((el) => [el.dataset.acteur, el]),
  );
  const liens = [...carte.querySelectorAll('[data-relations] li')].map((li) => ({
    li,
    de: li.dataset.de,
    vers: li.dataset.vers,
    type: li.dataset.type,
    pointille: li.dataset.pointille === 'true',
    libelle: li.querySelector('[data-libelle]')?.textContent ?? '',
  }));

  let selection = null;
  let etiquettes = [];
  // Liens à tracer au prochain dessin : 'tout' (première apparition), 'actifs' (nouvelle sélection)
  let aTracer = null;

  // --- Sélection -------------------------------------------------------------
  const selectionner = (id) => {
    selection = id === selection ? null : id;
    const lies = new Set();
    for (const l of liens) {
      const concerne = selection !== null && (l.de === selection || l.vers === selection);
      l.li.hidden = selection !== null && !concerne;
      if (concerne) lies.add(l.de === selection ? l.vers : l.de);
    }
    for (const [idActeur, el] of cartes) {
      el.classList.toggle('est-selectionne', idActeur === selection);
      el.classList.toggle('est-lie', lies.has(idActeur));
      el.querySelector('[data-acteur-bouton]')?.setAttribute(
        'aria-pressed',
        String(idActeur === selection),
      );
    }

    if (selection === null) {
      delete carte.dataset.selection;
      titre.textContent = `Toutes les relations (${liens.length})`;
    } else {
      carte.dataset.selection = selection;
      const nom = cartes.get(selection).querySelector('[data-acteur-bouton]').textContent.trim();
      const nombre = liens.filter((l) => !l.li.hidden).length;
      titre.textContent = `Relations de ${nom} (${nombre})`;
    }
    invite.hidden = selection !== null;
    titre.hidden = false;
    if (aTracer !== 'tout') aTracer = 'actifs';
    dessiner();
    journal('carte-acteurs', carte.id, 'sélection :', selection);
  };

  carte.addEventListener('click', (event) => {
    const bouton = event.target.closest('[data-acteur-bouton]');
    if (bouton) selectionner(bouton.dataset.acteurBouton);
  });
  carte.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && selection !== null) selectionner(selection);
  });

  // --- Tracé -----------------------------------------------------------------
  const dessiner = parImage(() => {
    for (const e of etiquettes) e.remove();
    etiquettes = [];
    svg.replaceChildren();
    if (!ECRAN_LARGE.matches || carte.hidden || plan.offsetWidth === 0) return;

    const origine = plan.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${origine.width} ${origine.height}`);
    svg.append(definirFleches());

    const boites = new Map();
    for (const [id, el] of cartes) boites.set(id, boiteRelative(el, origine));

    const traces = calculerTraces(liens, boites);
    // Une étiquette posée entre deux colonnes ne doit pas déborder sur les cartes.
    const couloir = parseFloat(getComputedStyle(plan).columnGap) - 8;
    const mode = aTracer;
    aTracer = null;
    let rang = 0;
    for (const trace of traces) {
      const actif =
        selection !== null && (trace.lien.de === selection || trace.lien.vers === selection);
      const chemin = document.createElementNS(SVG, 'path');
      chemin.setAttribute('d', trace.d);
      chemin.setAttribute('marker-end', `url(#fleche-${trace.lien.type})`);
      chemin.classList.add('lien', `lien--${trace.lien.type}`);
      if (trace.lien.pointille) chemin.classList.add('lien--pointille');
      // pathLength = 1 permet de tracer le lien de 0 à 100 % (sauf les pointillés, dont il fausserait les tirets)
      else chemin.setAttribute('pathLength', '1');
      if (actif) chemin.classList.add('est-actif');
      if (mode === 'tout' || (mode === 'actifs' && actif)) {
        chemin.classList.add('est-trace');
        chemin.style.setProperty('--retard', `${rang++ * (mode === 'tout' ? 55 : 90)}ms`);
      }
      svg.append(chemin);
      if (actif) etiquettes.push(placerEtiquette(plan, trace, trace.memeColonne ? null : couloir));
    }
    eviterChevauchements(etiquettes);
  });

  new ResizeObserver(dessiner).observe(plan);
  // Première apparition à l'écran : tous les liens se tracent
  const premiereVue = new IntersectionObserver(
    (entrees) => {
      if (!entrees.some((e) => e.isIntersecting)) return;
      aTracer = 'tout';
      dessiner();
      premiereVue.disconnect();
    },
    { threshold: 0.25 },
  );
  premiereVue.observe(plan);
  ECRAN_LARGE.addEventListener('change', dessiner);
  carte.closest('[data-onglets]')?.addEventListener('onglets:change', dessiner);
  document.fonts?.ready.then(dessiner);

  selectionner(null);
}

/** Rectangle d'un élément, relatif au plan de la carte. */
function boiteRelative(el, origine) {
  const r = el.getBoundingClientRect();
  return {
    gauche: r.left - origine.left,
    droite: r.right - origine.left,
    haut: r.top - origine.top,
    bas: r.bottom - origine.top,
    get cx() {
      return (this.gauche + this.droite) / 2;
    },
    get cy() {
      return (this.haut + this.bas) / 2;
    },
  };
}

/**
 * Pour chaque lien : côté de départ et d'arrivée, puis « ports » répartis le long
 * de chaque côté pour que plusieurs liens partant d'une même carte ne se superposent pas.
 */
function calculerTraces(liens, boites) {
  const traces = liens
    .filter((lien) => boites.has(lien.de) && boites.has(lien.vers))
    .map((lien) => {
      const a = boites.get(lien.de);
      const b = boites.get(lien.vers);
      const memeColonne = a.droite > b.gauche && b.droite > a.gauche;
      let cotes;
      if (memeColonne) cotes = a.cy < b.cy ? ['bas', 'haut'] : ['haut', 'bas'];
      else cotes = a.cx < b.cx ? ['droite', 'gauche'] : ['gauche', 'droite'];
      return { lien, a, b, coteA: cotes[0], coteB: cotes[1], memeColonne };
    });

  // Regroupe les extrémités par (carte, côté) puis les répartit.
  const ports = new Map();
  const ajouter = (cle, trace, extremite, autre) => {
    if (!ports.has(cle)) ports.set(cle, []);
    ports.get(cle).push({ trace, extremite, autre });
  };
  for (const t of traces) {
    ajouter(`${t.lien.de}|${t.coteA}`, t, 'depart', t.b);
    ajouter(`${t.lien.vers}|${t.coteB}`, t, 'arrivee', t.a);
  }
  for (const [cle, liste] of ports) {
    const cote = cle.split('|')[1];
    const vertical = cote === 'gauche' || cote === 'droite';
    liste.sort((p, q) => (vertical ? p.autre.cy - q.autre.cy : p.autre.cx - q.autre.cx));
    liste.forEach((port, i) => {
      const boite = port.extremite === 'depart' ? port.trace.a : port.trace.b;
      const part = (i + 1) / (liste.length + 1);
      const point = vertical
        ? {
            x: cote === 'droite' ? boite.droite : boite.gauche,
            y: boite.haut + (boite.bas - boite.haut) * (0.2 + 0.6 * part),
          }
        : {
            x: boite.gauche + (boite.droite - boite.gauche) * (0.3 + 0.4 * part),
            y: cote === 'bas' ? boite.bas : boite.haut,
          };
      port.trace[port.extremite] = point;
    });
  }

  // Décale les segments verticaux qui partagent le même couloir entre deux colonnes.
  const couloirs = new Map();
  for (const t of traces) {
    if (t.memeColonne) continue;
    const cle = Math.round((t.depart.x + t.arrivee.x) / 2);
    if (!couloirs.has(cle)) couloirs.set(cle, []);
    couloirs.get(cle).push(t);
  }
  for (const [milieu, liste] of couloirs) {
    liste.forEach((t, i) => {
      t.xm = milieu + (i - (liste.length - 1) / 2) * ECART_COUDE;
    });
  }

  for (const t of traces) {
    const { x: x1, y: y1 } = t.depart;
    const { x: x2, y: y2 } = t.arrivee;
    const recul = 6; // la pointe de flèche s'arrête juste avant la carte
    if (t.memeColonne) {
      const sens = y2 > y1 ? 1 : -1;
      t.d = `M ${x1} ${y1} V ${y2 - sens * recul}`;
      t.milieu = { x: x1, y: (y1 + y2) / 2 };
    } else if (Math.abs(y1 - y2) < 2) {
      const sens = x2 > x1 ? 1 : -1;
      t.d = `M ${x1} ${y1} H ${x2 - sens * recul}`;
      t.milieu = { x: (x1 + x2) / 2, y: y1 };
    } else {
      const sens = x2 > x1 ? 1 : -1;
      t.d = `M ${x1} ${y1} H ${t.xm} V ${y2} H ${x2 - sens * recul}`;
      t.milieu = { x: t.xm, y: (y1 + y2) / 2 };
    }
  }
  return traces;
}

function definirFleches() {
  const defs = document.createElementNS(SVG, 'defs');
  for (const type of ['conflit', 'soutien', 'juridique']) {
    const marqueur = document.createElementNS(SVG, 'marker');
    marqueur.id = `fleche-${type}`;
    for (const [nom, valeur] of Object.entries({
      viewBox: '0 0 10 10',
      refX: '2',
      refY: '5',
      markerWidth: '7',
      markerHeight: '7',
      orient: 'auto-start-reverse',
    })) {
      marqueur.setAttribute(nom, valeur);
    }
    const pointe = document.createElementNS(SVG, 'path');
    pointe.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z');
    pointe.style.fill = `var(--color-${type})`;
    marqueur.append(pointe);
    defs.append(marqueur);
  }
  return defs;
}

function placerEtiquette(plan, trace, largeurMax) {
  const etiquette = document.createElement('span');
  etiquette.className = 'lien-etiquette';
  if (largeurMax > 0) etiquette.style.maxWidth = `${largeurMax}px`;
  etiquette.textContent = trace.lien.libelle;
  etiquette.style.left = `${trace.milieu.x}px`;
  etiquette.style.top = `${trace.milieu.y}px`;
  etiquette.style.setProperty('--type', `var(--color-${trace.lien.type})`);
  plan.append(etiquette);
  return etiquette;
}

/** Décale vers le bas une étiquette qui en recouvre une autre. */
function eviterChevauchements(etiquettes) {
  const placees = [];
  for (const etiquette of etiquettes) {
    let r = etiquette.getBoundingClientRect();
    for (const autre of placees) {
      const chevauche =
        r.left < autre.right &&
        r.right > autre.left &&
        r.top < autre.bottom &&
        r.bottom > autre.top;
      if (chevauche) {
        const decalage = autre.bottom - r.top + 4;
        etiquette.style.top = `${parseFloat(etiquette.style.top) + decalage}px`;
        r = etiquette.getBoundingClientRect();
      }
    }
    placees.push(r);
  }
}
