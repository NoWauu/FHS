import { disposerHemicycle } from './hemicycle';

describe('disposerHemicycle', () => {
  const blocs = [
    { id: 'a', nom: 'A', sieges: 19, couleur: 'neutre' },
    { id: 'b', nom: 'B', sieges: 48, couleur: 'societe' },
    { id: 'c', nom: 'C', sieges: 53, couleur: 'etat' },
  ];

  it('pose exactement un siège par député, bloc par bloc', () => {
    const { sieges } = disposerHemicycle(blocs, 120);
    expect(sieges).toHaveLength(120);
    for (const bloc of blocs) {
      expect(sieges.filter((s) => s.bloc === bloc.id)).toHaveLength(bloc.sieges);
    }
  });

  it('range les blocs de gauche à droite', () => {
    const { sieges } = disposerHemicycle(blocs, 120);
    const xMoyen = (id: string) => {
      const xs = sieges.filter((s) => s.bloc === id).map((s) => Number(s.x));
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(xMoyen('a')).toBeLessThan(xMoyen('b'));
    expect(xMoyen('b')).toBeLessThan(xMoyen('c'));
  });

  it('garde tous les sièges dans le demi-disque', () => {
    const { sieges } = disposerHemicycle(blocs, 120);
    for (const s of sieges) {
      expect(Math.hypot(Number(s.x), Number(s.y))).toBeLessThanOrEqual(1.0001);
      expect(Number(s.y)).toBeLessThanOrEqual(0);
    }
  });
});
