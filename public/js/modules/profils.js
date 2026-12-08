/**
 * Avoir 18 ans : à chaque changement de profil, le verdict s'imprime comme un tampon
 * (animation CSS .est-tamponne, voir assets/styles/mouvement.css).
 */
export function initProfils() {
  const profils = document.querySelector('[data-profils]');
  if (!profils) return;

  const tamponner = (panneau) => {
    const statut = panneau?.querySelector('[data-tampon]');
    if (!statut) return;
    statut.classList.remove('est-tamponne');
    void statut.offsetWidth; // relance l'animation
    statut.classList.add('est-tamponne');
  };

  profils.addEventListener('onglets:change', (event) => tamponner(event.detail.panneau));

  // Premier tampon quand la section arrive à l'écran
  const observateur = new IntersectionObserver(
    (entrees) => {
      if (!entrees.some((e) => e.isIntersecting)) return;
      tamponner(profils.querySelector('[data-onglets-panneau]:not([hidden])'));
      observateur.disconnect();
    },
    { threshold: 0.4 },
  );
  observateur.observe(profils);
}
