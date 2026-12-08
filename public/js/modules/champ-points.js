/**
 * Champ de points WebGL2 : « chaque point est une personne ».
 *
 * Le champ connaît une liste de formations ({ total, allumes, disposition }). Chaque
 * formation range ses `total` points en grille dans une zone de l'écran ; `allumes` d'entre
 * eux sont en couleur signal. On passe d'une formation à l'autre avec une valeur continue
 * `scene` (0 = première formation, 1,5 = à mi-chemin entre la deuxième et la troisième).
 *
 * Choix techniques (pour le débogage) :
 * - pas de Three.js : un seul programme de shaders suffit pour 63 000 points ;
 * - chaque formation est un tampon GPU (x, y, visible, allumé) ; pour une transition, on
 *   branche le tampon de départ sur `aDe` et celui d'arrivée sur `aVers`, le shader interpole ;
 * - les points absents d'une formation se replient sur un point présent (même position) :
 *   ils « naissent » des 400 de 1948, ou se fondent dans les 24 000 convocations ;
 * - aucune allocation par image ; rendu à la demande (`rendre`), la boucle est fournie
 *   par l'appelant (prologue.js, via le ticker de GSAP) ;
 * - performance : un point invisible dans ses deux formations est rejeté dès le vertex
 *   shader (sinon les 62 600 points cachés, empilés sous les 400 de 1948, seraient tous
 *   dessinés en transparent : c'est ce qui ralentissait le premier écran) ; seule la
 *   première formation est calculée au chargement, les autres quand le navigateur est libre ;
 * - `reduireQualite()` (appelé par prologue.js sur une machine lente) : résolution 1×, plus de
 *   respiration, et le champ n'est redessiné que lorsque quelque chose change.
 */

const SOMMETS = `#version 300 es
in vec4 aDe;     // x, y (px CSS), visible, allumé : formation de départ
in vec4 aVers;   // formation d'arrivée
in float aGraine;

uniform vec2 uResolution;
uniform float uT;
uniform float uTailleDe;
uniform float uTailleVers;
uniform float uIntro;
uniform float uTemps;
uniform vec2 uPointeur;
uniform float uDpr;
uniform float uRespiration;

out float vAllume;
out float vAlpha;
out float vTaille;

void main() {
  // Chaque point part avec un léger retard qui dépend de sa graine : la foule se déplace par vagues.
  float t = clamp((uT - aGraine * 0.35) / 0.65, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);

  float apparu = smoothstep(aGraine - 0.04, aGraine, uIntro);
  vAlpha = mix(aDe.z, aVers.z, t) * apparu;
  // Point invisible : rejeté hors de l'écran, il ne coûte aucun pixel au processeur graphique
  if (vAlpha < 0.004) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAllume = 0.0;
    vTaille = 0.0;
    return;
  }

  vec2 p = mix(aDe.xy, aVers.xy, t);
  // Respiration : chaque point oscille de moins d'un pixel
  p += vec2(sin(uTemps * 0.7 + aGraine * 40.0), cos(uTemps * 0.6 + aGraine * 31.0)) * 0.55 * uRespiration;
  // Le pointeur écarte la foule
  vec2 d = p - uPointeur;
  float dist = length(d);
  float rayon = 110.0;
  if (dist < rayon && dist > 0.001) {
    float f = 1.0 - dist / rayon;
    p += normalize(d) * f * f * 22.0;
  }

  vAllume = mix(aDe.w, aVers.w, t);

  vec2 clip = (p / uResolution) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  // Un point qui naît a d'emblée la taille de sa nouvelle formation, un point qui disparaît
  // garde la sienne : pas de gros points transparents pendant les transitions
  float taille = aDe.z < 0.5 ? uTailleVers : (aVers.z < 0.5 ? uTailleDe : mix(uTailleDe, uTailleVers, t));
  vTaille = taille * uDpr * (1.0 + vAllume * 0.2);
  gl_PointSize = max(1.0, vTaille);
}`;

const FRAGMENTS = `#version 300 es
precision mediump float;

uniform vec3 uEteint;
uniform vec3 uAllume;
uniform float uAlphaEteint;

in float vAllume;
in float vAlpha;
in float vTaille;
out vec4 couleur;

void main() {
  // Disques lissés, sauf pour les tout petits points (carrés, plus lisibles)
  float bord = 1.0;
  if (vTaille >= 3.0) {
    float d = length(gl_PointCoord - 0.5);
    bord = smoothstep(0.5, 0.5 - 1.5 / vTaille, d);
  }
  float a = mix(uAlphaEteint, 1.0, vAllume) * vAlpha * bord;
  if (a <= 0.003) discard;
  couleur = vec4(mix(uEteint, uAllume, vAllume) * a, a); // alpha prémultiplié
}`;

const DPR_MAX = 2;
const ESPACEMENT_MAX = 26; // px CSS entre deux points, pour les petites formations

export class ChampPoints {
  /**
   * Le navigateur connaît-il WebGL2 ? (Vérification sans créer de contexte, ce qui coûte
   * cher ; si la carte graphique refuse, le constructeur échoue et l'appelant se replie.)
   */
  static disponible() {
    return typeof WebGL2RenderingContext !== 'undefined';
  }

  /**
   * @param {HTMLCanvasElement} toile
   * @param {{ formations: {total:number, allumes:number, disposition:'bloc'|'disperse'}[],
   *           zone: (largeur:number, hauteur:number) => {x:number,y:number,w:number,h:number},
   *           surPerte?: () => void }} options
   */
  constructor(toile, { formations, zone, surPerte }) {
    const gl = toile.getContext('webgl2', {
      antialias: false,
      alpha: true,
      premultipliedAlpha: true,
    });
    if (!gl) throw new Error('WebGL2 indisponible');
    this.toile = toile;
    this.gl = gl;
    this.formations = formations;
    this.zone = zone;
    this.n = Math.max(...formations.map((f) => f.total));
    this.pointeur = [-1e4, -1e4];
    this.couleurs = { eteint: [0.66, 0.65, 0.56], allume: [1, 0.75, 0.14], alphaEteint: 0.55 };
    this.tailles = formations.map(() => 2);

    this.programme = creerProgramme(gl, SOMMETS, FRAGMENTS);
    this.attributs = {
      de: gl.getAttribLocation(this.programme, 'aDe'),
      vers: gl.getAttribLocation(this.programme, 'aVers'),
      graine: gl.getAttribLocation(this.programme, 'aGraine'),
    };
    this.uniformes = Object.fromEntries(
      [
        'uResolution',
        'uT',
        'uTailleDe',
        'uTailleVers',
        'uIntro',
        'uTemps',
        'uPointeur',
        'uDpr',
        'uEteint',
        'uAllume',
        'uAlphaEteint',
        'uRespiration',
      ].map((nom) => [nom, gl.getUniformLocation(this.programme, nom)]),
    );

    // Graines : un nombre au hasard (reproductible) par point
    const aleatoire = generateur(1948);
    const graines = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) graines[i] = aleatoire();
    this.tamponGraines = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tamponGraines);
    gl.bufferData(gl.ARRAY_BUFFER, graines, gl.STATIC_DRAW);

    this.tampons = formations.map(() => gl.createBuffer());
    this.donnees = formations.map(() => new Float32Array(this.n * 4));
    this.pretes = formations.map(() => false);
    this.dprMax = DPR_MAX;
    this.respiration = true;
    this.dernier = null; // état de la dernière image dessinée (rendu à la demande)

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.surPerte = surPerte;
    this.perdu = false;
    this.quandPerte = (event) => {
      event.preventDefault();
      this.perdu = true;
      this.surPerte?.();
    };
    toile.addEventListener('webglcontextlost', this.quandPerte);

    this.redimensionner();
  }

  /** Couleurs des points éteints et allumés (hex CSS), relues à chaque changement de thème. */
  definirCouleurs({ eteint, allume, alphaEteint }) {
    this.couleurs = { eteint: hexVersRvb(eteint), allume: hexVersRvb(allume), alphaEteint };
    this.dernier = null;
  }

  /** Position du pointeur en px CSS relatifs à la toile, ou null quand il sort. */
  definirPointeur(x, y) {
    this.pointeur = x == null ? [-1e4, -1e4] : [x, y];
    this.dernier = null;
  }

  /** Machine lente : résolution 1×, foule immobile, redessinée seulement quand elle change. */
  reduireQualite() {
    if (!this.respiration && this.dprMax === 1) return false;
    this.respiration = false;
    this.dprMax = 1;
    this.ajusterToile();
    return true;
  }

  /**
   * À appeler quand la taille de la toile change. Renvoie false si elle n'a pas changé.
   * Seule la première formation est recalculée tout de suite ; les autres le sont quand le
   * navigateur est libre, ou au plus tard quand une transition en a besoin (`preparer`).
   */
  redimensionner() {
    const largeur = this.toile.clientWidth || innerWidth;
    const hauteur = this.toile.clientHeight || innerHeight;
    if (largeur === this.largeur && hauteur === this.hauteur) return false;
    this.largeur = largeur;
    this.hauteur = hauteur;
    this.ajusterToile();
    this.zoneCourante = this.zone(largeur, hauteur);
    this.pretes.fill(false);
    this.preparer(0);
    const auRepos = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
    for (let f = 1; f < this.formations.length; f++) auRepos(() => this.preparer(f));
    return true;
  }

  ajusterToile() {
    const { gl, toile } = this;
    this.dpr = Math.min(devicePixelRatio || 1, this.dprMax);
    toile.width = Math.round(this.largeur * this.dpr);
    toile.height = Math.round(this.hauteur * this.dpr);
    gl.viewport(0, 0, toile.width, toile.height);
    this.dernier = null;
  }

  /** Calcule la grille d'une formation et l'envoie au GPU, si ce n'est pas déjà fait. */
  preparer(f) {
    if (this.pretes[f] || this.perdu) return;
    const { gl } = this;
    this.tailles[f] = disposer(
      this.formations[f],
      this.zoneCourante,
      this.donnees[f],
      this.n,
      1948 + f,
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tampons[f]);
    gl.bufferData(gl.ARRAY_BUFFER, this.donnees[f], gl.STATIC_DRAW);
    this.pretes[f] = true;
    this.dernier = null;
  }

  /**
   * Dessine une image.
   * @param {{ scene:number, intro:number, temps:number }} etat
   */
  rendre({ scene, intro, temps }) {
    if (this.perdu) return;
    const { gl, uniformes: u, attributs: a } = this;
    const dernier = this.formations.length - 1;
    const s = Math.min(Math.max(scene, 0), dernier);
    const de = Math.min(Math.floor(s), dernier);
    const vers = Math.min(de + 1, dernier);
    const t = de === vers ? 0 : s - de;

    // Sans respiration, une image identique à la précédente n'est pas redessinée
    if (!this.respiration) {
      const d = this.dernier;
      if (d && d.scene === s && d.intro === intro) return;
      this.dernier = { scene: s, intro };
    }
    this.preparer(de);
    this.preparer(vers);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.programme);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.tampons[de]);
    gl.enableVertexAttribArray(a.de);
    gl.vertexAttribPointer(a.de, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tampons[vers]);
    gl.enableVertexAttribArray(a.vers);
    gl.vertexAttribPointer(a.vers, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tamponGraines);
    gl.enableVertexAttribArray(a.graine);
    gl.vertexAttribPointer(a.graine, 1, gl.FLOAT, false, 0, 0);

    gl.uniform2f(u.uResolution, this.largeur, this.hauteur);
    gl.uniform1f(u.uT, t);
    gl.uniform1f(u.uTailleDe, this.tailles[de]);
    gl.uniform1f(u.uTailleVers, this.tailles[vers]);
    gl.uniform1f(u.uIntro, intro);
    gl.uniform1f(u.uTemps, temps);
    gl.uniform2f(u.uPointeur, this.pointeur[0], this.pointeur[1]);
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform3fv(u.uEteint, this.couleurs.eteint);
    gl.uniform3fv(u.uAllume, this.couleurs.allume);
    gl.uniform1f(u.uAlphaEteint, this.couleurs.alphaEteint);
    gl.uniform1f(u.uRespiration, this.respiration ? 1 : 0);

    gl.drawArrays(gl.POINTS, 0, this.n);
  }

  /** Libère toutes les ressources GPU. */
  detruire() {
    const { gl } = this;
    this.toile.removeEventListener('webglcontextlost', this.quandPerte);
    for (const tampon of [...this.tampons, this.tamponGraines]) gl.deleteBuffer(tampon);
    gl.deleteProgram(this.programme);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/**
 * Range une formation en grille dans la zone et remplit `sortie` (n × [x, y, visible, allumé]).
 * Renvoie la taille d'un point (px CSS).
 */
function disposer({ total, allumes, disposition }, zone, sortie, n, graine) {
  // Espacement : la grille de `total` cellules carrées la plus grande qui tient dans la zone
  let pas = Math.min(Math.sqrt((zone.w * zone.h) / total), ESPACEMENT_MAX);
  // Petite formation (espacement plafonné) : grille carrée, plus lisible qu'une bande
  const petite = pas === ESPACEMENT_MAX;
  let colonnes = petite ? Math.ceil(Math.sqrt(total)) : Math.max(1, Math.floor(zone.w / pas));
  let lignes = Math.ceil(total / colonnes);
  while (lignes * pas > zone.h && pas > 0.5) {
    pas *= 0.97;
    if (!petite) colonnes = Math.max(1, Math.floor(zone.w / pas));
    lignes = Math.ceil(total / colonnes);
  }
  const x0 = zone.x + (zone.w - colonnes * pas) / 2 + pas / 2;
  const y0 = zone.y + (zone.h - lignes * pas) / 2 + pas / 2;
  const cellule = (k) => [x0 + (k % colonnes) * pas, y0 + Math.floor(k / colonnes) * pas];

  // Ordre des cellules : pour « bloc », les `allumes` premiers points occupent un carré au centre
  const ordre = new Int32Array(total);
  const allume = new Uint8Array(total);
  if (disposition === 'bloc' && allumes > 0 && allumes < total) {
    const cote = Math.ceil(Math.sqrt(allumes));
    const c0 = Math.max(0, Math.floor((colonnes - cote) / 2));
    const l0 = Math.max(0, Math.floor((lignes - Math.ceil(allumes / cote)) / 2));
    const dansBloc = new Uint8Array(total);
    let i = 0;
    for (let l = 0; i < allumes && l0 + l < lignes; l++) {
      for (let c = 0; c < cote && i < allumes; c++) {
        const k = (l0 + l) * colonnes + (c0 + c);
        if (k < total) {
          ordre[i] = k;
          dansBloc[k] = 1;
          allume[i] = 1;
          i++;
        }
      }
    }
    for (let k = 0; k < total; k++) if (!dansBloc[k]) ordre[i++] = k;
  } else {
    for (let k = 0; k < total; k++) ordre[k] = k;
    if (disposition === 'disperse') {
      // Tirage reproductible de `allumes` points parmi `total` (Fisher-Yates partiel)
      const aleatoire = generateur(graine);
      const indices = new Int32Array(total);
      for (let k = 0; k < total; k++) indices[k] = k;
      for (let j = 0; j < Math.min(allumes, total); j++) {
        const r = j + Math.floor(aleatoire() * (total - j));
        [indices[j], indices[r]] = [indices[r], indices[j]];
        allume[indices[j]] = 1;
      }
    } else {
      allume.fill(allumes >= total ? 1 : 0);
    }
  }

  for (let i = 0; i < n; i++) {
    const present = i < total;
    const source = present ? i : i % total; // un point absent se replie sur un point présent
    const [x, y] = cellule(ordre[source]);
    sortie[i * 4] = x;
    sortie[i * 4 + 1] = y;
    sortie[i * 4 + 2] = present ? 1 : 0;
    sortie[i * 4 + 3] = present ? allume[i] : allume[source];
  }
  return Math.max(1.1, Math.min(pas * 0.58, 15));
}

function creerProgramme(gl, sourceSommets, sourceFragments) {
  const compiler = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(`Shader invalide : ${gl.getShaderInfoLog(shader)}`);
    }
    return shader;
  };
  const programme = gl.createProgram();
  const vs = compiler(gl.VERTEX_SHADER, sourceSommets);
  const fs = compiler(gl.FRAGMENT_SHADER, sourceFragments);
  gl.attachShader(programme, vs);
  gl.attachShader(programme, fs);
  gl.linkProgram(programme);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(programme, gl.LINK_STATUS)) {
    throw new Error(`Programme invalide : ${gl.getProgramInfoLog(programme)}`);
  }
  return programme;
}

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
function generateur(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexVersRvb(hex) {
  const v = hex.trim().replace('#', '');
  const plein = v.length === 3 ? [...v].map((c) => c + c).join('') : v;
  const n = Number.parseInt(plein, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
