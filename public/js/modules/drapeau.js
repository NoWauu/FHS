/**
 * Drapeau d'Israël en WebGL2, pour la scène « Le même tissu » (tissu.js).
 *
 * Le tissu est une grille de 120 × 80 cases. Le vertex shader le fait onduler (trois ondes
 * qui partent de la hampe, amplitude nulle côté hampe) et calcule la normale exacte de la
 * surface, pour l'éclairage. Le fragment shader dessine le motif à partir des coordonnées
 * du tissu, aux proportions de la loi sur le drapeau (220 × 160, bandes de 25 à 15 des
 * bords) : rien n'est une image, tout reste net quand la caméra plonge dans le tissu.
 *
 * Paramètres de `rendre` (tous entre 0 et 1, sauf le temps) :
 *   etoile   1 = étoile de David entière, 0 = effacée (les fils disparaissent un à un)
 *   approche 0 = drapeau entier à l'écran, 1 = caméra collée au blanc du tissu
 *   voile    fondu final vers la couleur du papier (section suivante)
 *   vent     force du vent (1 = brise)
 */

const SOMMETS = `#version 300 es
in vec2 aUv;

uniform float uTemps;
uniform float uVent;
uniform float uLacet;
uniform float uAspect;
uniform float uFov;
uniform vec3 uOeil;
uniform vec3 uCible;
uniform vec2 uTaille;

out vec2 vUv;
out vec3 vNormale;
out vec3 vPos;

void main() {
  float u = aUv.x;
  float v = aUv.y;
  float t = uTemps;

  // L'amplitude grandit depuis la hampe (u = 0), où le tissu est attaché
  float a = pow(u, 1.25);
  float da = 1.25 * pow(max(u, 1e-4), 0.25);

  float s = 0.0;
  float su = 0.0;
  float sv = 0.0;
  // Trois ondes : longueur, inclinaison, vitesse et phase différentes
  #define ONDE(A, K, M, W, P) { float ph = K * u + M * v - W * t + P; s += A * sin(ph); su += A * K * cos(ph); sv += A * M * cos(ph); }
  ONDE(0.11, 5.5, 1.4, 2.3, 0.0)
  ONDE(0.05, 11.0, -2.6, 3.6, 1.7)
  ONDE(0.018, 21.0, 4.0, 5.1, 4.2)

  float z = a * s * uVent;
  float dzu = (da * s + a * su) * uVent;
  float dzv = a * sv * uVent;

  vec3 p = vec3((u - 0.5) * uTaille.x, (v - 0.5) * uTaille.y, z);
  p.y -= 0.035 * u * u;                       // le bout libre tombe un peu
  p.x -= 0.025 * u * uVent * abs(s) * 6.0;    // et se rétracte quand il ondule fort

  // Normale : produit vectoriel des deux tangentes de la surface
  vec3 n = normalize(vec3(-uTaille.y * dzu, -uTaille.x * dzv, uTaille.x * uTaille.y));

  // Drapeau légèrement tourné (lacet), pour la profondeur
  float c = cos(uLacet);
  float si = sin(uLacet);
  mat3 r = mat3(c, 0.0, -si, 0.0, 1.0, 0.0, si, 0.0, c);
  p = r * p;
  n = r * n;

  vUv = aUv;
  vPos = p;
  vNormale = n;

  // Caméra « regarde vers » + perspective
  vec3 f = normalize(uCible - uOeil);
  vec3 droite = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 haut = cross(droite, f);
  vec3 d = p - uOeil;
  vec3 cam = vec3(dot(d, droite), dot(d, haut), -dot(d, f));
  float g = 1.0 / tan(uFov * 0.5);
  float proche = 0.01;
  float loin = 40.0;
  gl_Position = vec4(
    cam.x * g / uAspect,
    cam.y * g,
    (cam.z * (loin + proche) + 2.0 * loin * proche) / (proche - loin),
    -cam.z
  );
}`;

const FRAGMENTS = `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vNormale;
in vec3 vPos;

uniform vec3 uOeil;
uniform float uEtoile;
uniform float uVoile;
uniform vec3 uPapier;
uniform vec3 uBleu;

out vec4 couleur;

// Distance signée à un triangle équilatéral de demi-côté r (Inigo Quilez)
float triangle(vec2 p, float r) {
  const float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.0;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

float hasard(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  // Coordonnées du tissu en unités de la loi sur le drapeau (220 × 160)
  vec2 q = vUv * vec2(220.0, 160.0);

  float aa = fwidth(q.y);
  float bandes =
    smoothstep(15.0 - aa, 15.0 + aa, q.y) * (1.0 - smoothstep(40.0 - aa, 40.0 + aa, q.y)) +
    smoothstep(120.0 - aa, 120.0 + aa, q.y) * (1.0 - smoothstep(145.0 - aa, 145.0 + aa, q.y));

  // Étoile de David : deux triangles de 33 de rayon, traits de 5,5
  vec2 c = q - vec2(110.0, 80.0);
  float demiCote = 33.0 * 0.8660254;
  float fw = fwidth(c.x) + fwidth(c.y);
  float trait = 2.75;
  float etoile = max(
    1.0 - smoothstep(trait - fw, trait + fw, abs(triangle(c, demiCote))),
    1.0 - smoothstep(trait - fw, trait + fw, abs(triangle(vec2(c.x, -c.y), demiCote)))
  );
  // Effacement fil à fil : chaque segment de fil a son seuil
  float fil = hasard(floor(vec2(q.x * 0.35, q.y * 1.4)));
  etoile *= smoothstep(fil - 0.06, fil + 0.06, uEtoile * 1.12 - 0.06);

  float bleu = clamp(bandes + etoile, 0.0, 1.0);
  vec3 base = mix(vec3(0.94, 0.935, 0.915), uBleu, bleu);

  // Trame du tissu : visible seulement de près (sinon moiré)
  float pas = fwidth(q.x) * 1.6;
  float trame = 1.0 + 0.045 * (1.0 - smoothstep(0.15, 0.5, pas)) * sin(q.x * 10.05) * sin(q.y * 10.05);

  // Éclairage de nuit : lumière sodium de face à gauche, contre-jour froid, peu d'ambiance
  vec3 n = normalize(vNormale);
  vec3 vue = normalize(uOeil - vPos);
  if (dot(n, vue) < 0.0) n = -n;
  vec3 cle = normalize(vec3(-0.55, 0.6, 0.75));
  vec3 contre = normalize(vec3(0.7, -0.25, 0.55));
  float enveloppe = max((dot(n, cle) + 0.35) / 1.35, 0.0);
  vec3 lumiere =
    vec3(1.0, 0.85, 0.62) * enveloppe * 1.05 +
    vec3(0.32, 0.4, 0.58) * max(dot(n, contre), 0.0) * 0.35 +
    vec3(0.13, 0.13, 0.12);
  float lustre = pow(1.0 - max(dot(n, vue), 0.0), 3.0) * 0.16;

  vec3 col = base * lumiere * trame + lustre * vec3(1.0, 0.9, 0.75);
  col = col / (col + 0.8) * 1.55; // compression douce des hautes lumières
  col = mix(col, uPapier, uVoile);
  couleur = vec4(col, 1.0);
}`;

const COLONNES = 120;
const LIGNES = 80;
const DPR_MAX = 2;
const TAILLE = [2.2, 1.6]; // proportions 220 × 160

export class Drapeau {
  /** WebGL2 connu du navigateur ? (sans créer de contexte : voir ChampPoints.disponible) */
  static disponible() {
    return typeof WebGL2RenderingContext !== 'undefined';
  }

  /** @param {HTMLCanvasElement} toile @param {{ surPerte?: () => void }} options */
  constructor(toile, { surPerte } = {}) {
    const gl = toile.getContext('webgl2', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
    });
    if (!gl) throw new Error('WebGL2 indisponible');
    this.toile = toile;
    this.gl = gl;
    this.papier = [0.91, 0.9, 0.86];
    this.bleu = [0.0, 0.17, 0.6];

    this.programme = creerProgramme(gl, SOMMETS, FRAGMENTS);
    this.u = Object.fromEntries(
      [
        'uTemps',
        'uVent',
        'uLacet',
        'uAspect',
        'uFov',
        'uOeil',
        'uCible',
        'uTaille',
        'uEtoile',
        'uVoile',
        'uPapier',
        'uBleu',
      ].map((nom) => [nom, gl.getUniformLocation(this.programme, nom)]),
    );

    // Grille du tissu : (COLONNES + 1) × (LIGNES + 1) sommets, deux triangles par case
    const uv = new Float32Array((COLONNES + 1) * (LIGNES + 1) * 2);
    let k = 0;
    for (let j = 0; j <= LIGNES; j++) {
      for (let i = 0; i <= COLONNES; i++) {
        uv[k++] = i / COLONNES;
        uv[k++] = j / LIGNES;
      }
    }
    const indices = new Uint16Array(COLONNES * LIGNES * 6);
    k = 0;
    for (let j = 0; j < LIGNES; j++) {
      for (let i = 0; i < COLONNES; i++) {
        const a = j * (COLONNES + 1) + i;
        const b = a + 1;
        const c = a + COLONNES + 1;
        const d = c + 1;
        indices.set([a, b, c, b, d, c], k);
        k += 6;
      }
    }
    this.nIndices = indices.length;

    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.tamponUv = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tamponUv);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    const aUv = gl.getAttribLocation(this.programme, 'aUv');
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    this.tamponIndices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.tamponIndices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    gl.enable(gl.DEPTH_TEST);

    // Caméra : vecteurs réutilisés à chaque image (aucune allocation dans la boucle)
    this.oeil = new Float32Array(3);
    this.cible = new Float32Array(3);

    this.perdu = false;
    this.quandPerte = (event) => {
      event.preventDefault();
      this.perdu = true;
      surPerte?.();
    };
    toile.addEventListener('webglcontextlost', this.quandPerte);
    this.redimensionner();
  }

  /** Couleur de la page de la section suivante, pour le fondu final (hex CSS). */
  definirPapier(hex) {
    this.papier = hexVersRvb(hex);
  }

  redimensionner() {
    const { gl, toile } = this;
    this.dpr = Math.min(devicePixelRatio || 1, DPR_MAX);
    this.largeur = toile.clientWidth || innerWidth;
    this.hauteur = toile.clientHeight || innerHeight;
    toile.width = Math.round(this.largeur * this.dpr);
    toile.height = Math.round(this.hauteur * this.dpr);
    gl.viewport(0, 0, toile.width, toile.height);
  }

  /**
   * @param {{ temps:number, etoile:number, approche:number, voile:number, vent:number,
   *           parallaxe:[number, number] }} etat
   */
  rendre({ temps, etoile, approche, voile, vent, parallaxe }) {
    if (this.perdu) return;
    const { gl, u } = this;
    const aspect = this.largeur / Math.max(1, this.hauteur);
    const fov = 0.62;
    const tangente = 2 * Math.tan(fov / 2);
    const large = this.largeur >= 1024;
    const lacet = -0.32;

    // Distance pour que le drapeau occupe ~56 % de la hauteur (ou ~86 % de la largeur en portrait)
    const distance = Math.max(TAILLE[1] / 0.56 / tangente, TAILLE[0] / 0.86 / (tangente * aspect));
    // Décalage, en fraction du champ visible : drapeau à droite sur grand écran (le texte est
    // à gauche), dans le quart haut de l'écran sur mobile (le texte est en bas)
    const visibleH = distance * tangente;
    const decalX = large ? -visibleH * aspect * 0.15 : 0;
    const decalY = large ? 0.02 : -visibleH * 0.25;

    // Approche : la caméra glisse face au tissu, jusqu'à ~0,35 du centre
    const e = approche * approche * (3 - 2 * approche);
    const nx = Math.sin(lacet);
    const nz = Math.cos(lacet);
    this.oeil[0] = mix(decalX + parallaxe[0] * 0.12, nx * 0.35, e);
    this.oeil[1] = mix(decalY + parallaxe[1] * 0.08, 0, e);
    this.oeil[2] = mix(distance, nz * 0.35, e);
    this.cible[0] = mix(decalX, 0, e);
    this.cible[1] = mix(decalY, 0, e);
    this.cible[2] = 0;

    const fond = voile; // le fond lui-même devient papier
    gl.clearColor(this.papier[0] * fond, this.papier[1] * fond, this.papier[2] * fond, fond);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.programme);
    gl.bindVertexArray(this.vao);
    gl.uniform1f(u.uTemps, temps);
    gl.uniform1f(u.uVent, vent * (1 - e * 0.85));
    gl.uniform1f(u.uLacet, lacet);
    gl.uniform1f(u.uAspect, aspect);
    gl.uniform1f(u.uFov, fov);
    gl.uniform3fv(u.uOeil, this.oeil);
    gl.uniform3fv(u.uCible, this.cible);
    gl.uniform2f(u.uTaille, TAILLE[0], TAILLE[1]);
    gl.uniform1f(u.uEtoile, etoile);
    gl.uniform1f(u.uVoile, voile);
    gl.uniform3fv(u.uPapier, this.papier);
    gl.uniform3fv(u.uBleu, this.bleu);
    gl.drawElements(gl.TRIANGLES, this.nIndices, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  detruire() {
    const { gl } = this;
    this.toile.removeEventListener('webglcontextlost', this.quandPerte);
    gl.deleteBuffer(this.tamponUv);
    gl.deleteBuffer(this.tamponIndices);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.programme);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const mix = (a, b, t) => a + (b - a) * t;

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

function hexVersRvb(hex) {
  const v = hex.trim().replace('#', '');
  const plein = v.length === 3 ? [...v].map((c) => c + c).join('') : v;
  const n = Number.parseInt(plein, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
