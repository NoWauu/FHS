/** Journal de débogage : silencieux sauf avec ?debug dans l'URL ou localStorage.debug = '1'. */
const actif = (() => {
  try {
    return (
      new URLSearchParams(location.search).has('debug') || localStorage.getItem('debug') === '1'
    );
  } catch {
    return false;
  }
})();

export function journal(module, ...details) {
  if (actif) console.debug(`[${module}]`, ...details);
}

/** Exécute `fn` au plus une fois par image (défilement, redimensionnement). */
export function parImage(fn) {
  let enAttente = false;
  return (...args) => {
    if (enAttente) return;
    enAttente = true;
    requestAnimationFrame(() => {
      enAttente = false;
      fn(...args);
    });
  };
}
