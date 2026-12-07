/**
 * Bulles d'information des appels de note ([3]) et des termes du lexique.
 *
 * Les données viennent de <script id="donnees-client" type="application/json">,
 * rempli par le serveur (src/site/site.presenter.ts). Sans JavaScript, les liens
 * mènent simplement à la page des sources ou au lexique.
 *
 * Souris : survol. Clavier : focus. Tactile : premier toucher = bulle, second = lien.
 */
import { journal } from './journal.js';

const DELAI_FERMETURE = 180;
const MARGE = 12;

export function initBulles() {
  const bulle = document.getElementById('bulle');
  const script = document.getElementById('donnees-client');
  if (!bulle || !script) return;

  const donnees = JSON.parse(script.textContent);
  let ancreCourante = null;
  let minuteur = null;

  const fermer = () => {
    bulle.hidden = true;
    ancreCourante?.removeAttribute('aria-describedby');
    ancreCourante = null;
  };
  const fermerBientot = () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(fermer, DELAI_FERMETURE);
  };

  const ouvrir = (ancre) => {
    clearTimeout(minuteur);
    if (ancre === ancreCourante) return;
    const contenu = construireContenu(ancre, donnees);
    if (!contenu) return;
    bulle.replaceChildren(...contenu);
    bulle.hidden = false;
    ancreCourante = ancre;
    ancre.setAttribute('aria-describedby', 'bulle');
    positionner(bulle, ancre);
    journal('bulles', ancre.dataset.source ?? ancre.dataset.terme);
  };

  const ancreDe = (cible) => cible.closest?.('.cite[data-source], .terme[data-terme]');

  document.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const ancre = ancreDe(event.target);
    if (ancre) ouvrir(ancre);
    else if (bulle.contains(event.target)) clearTimeout(minuteur);
  });
  document.addEventListener('pointerout', (event) => {
    if (event.pointerType === 'touch') return;
    if (ancreDe(event.target) || bulle.contains(event.target)) fermerBientot();
  });
  document.addEventListener('focusin', (event) => {
    const ancre = ancreDe(event.target);
    if (ancre) ouvrir(ancre);
    else if (!bulle.contains(event.target)) fermer();
  });
  document.addEventListener('click', (event) => {
    const ancre = ancreDe(event.target);
    if (ancre && event.pointerType === 'touch' && ancre !== ancreCourante) {
      event.preventDefault();
      ouvrir(ancre);
      return;
    }
    if (!ancre && !bulle.contains(event.target)) fermer();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !bulle.hidden) {
      const ancre = ancreCourante;
      fermer();
      ancre?.focus();
    }
  });
  addEventListener('scroll', () => ancreCourante && positionner(bulle, ancreCourante), {
    passive: true,
  });
}

/** Construit le contenu de la bulle avec des nœuds DOM (pas de HTML brut, sauf la définition). */
function construireContenu(ancre, donnees) {
  if (ancre.dataset.source) {
    const source = donnees.sources[ancre.dataset.source];
    if (!source) return null;
    const meta = [source.media, source.date].filter(Boolean).join(', ');
    const liens = element('p', 'bulle__liens');
    if (source.url) {
      const lien = element('a', '', 'Lire la source');
      lien.href = source.url;
      if (/^https?:/.test(source.url)) {
        lien.target = '_blank';
        lien.rel = 'noopener noreferrer';
      }
      liens.append(lien);
    }
    const tout = element('a', '', 'Toutes les sources');
    tout.href = ancre.getAttribute('href');
    liens.append(tout);

    return [
      element('p', 'bulle__type', `Source ${source.numero}`),
      element('p', 'bulle__titre', source.titre),
      element('p', 'bulle__meta', meta),
      ...(source.aVerifier
        ? [element('p', 'bulle__alerte', 'Source à vérifier (mode rédaction)')]
        : []),
      liens,
    ];
  }

  const terme = donnees.lexique[ancre.dataset.terme];
  if (!terme) return null;
  const titre = element('p', 'bulle__titre', terme.terme);
  if (terme.hebreu) {
    const hebreu = element('span', 'bulle__hebreu', terme.hebreu);
    hebreu.lang = 'he';
    hebreu.dir = 'rtl';
    titre.append(hebreu);
  }
  const definition = element('p', 'bulle__texte');
  definition.innerHTML = terme.definition; // HTML produit par le serveur à partir de lexique.yaml
  return [element('p', 'bulle__type', 'Lexique'), titre, definition];
}

function element(balise, classe, texte) {
  const el = document.createElement(balise);
  if (classe) el.className = classe;
  if (texte) el.textContent = texte;
  return el;
}

/** Place la bulle sous l'ancre (au-dessus s'il manque de place), sans sortir de l'écran. */
function positionner(bulle, ancre) {
  const a = ancre.getBoundingClientRect();
  const b = bulle.getBoundingClientRect();
  let top = a.bottom + 8;
  if (top + b.height > innerHeight - MARGE) top = Math.max(MARGE, a.top - b.height - 8);
  const left = Math.min(
    Math.max(MARGE, a.left + a.width / 2 - b.width / 2),
    innerWidth - b.width - MARGE,
  );
  bulle.style.top = `${Math.round(top)}px`;
  bulle.style.left = `${Math.round(left)}px`;
}
