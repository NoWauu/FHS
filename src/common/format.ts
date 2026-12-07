const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/** « 2024-06-25 » -> « 25 juin 2024 », « 2024-06 » -> « juin 2024 », « 2024 » -> « 2024 ». */
export function formatDateFr(iso: string | undefined): string {
  if (!iso) return '';
  const [annee, mois, jour] = iso.split('-');
  if (!mois) return annee;
  const nomMois = MOIS[Number(mois) - 1] ?? mois;
  if (!jour) return `${nomMois} ${annee}`;
  const j = Number(jour);
  return `${j === 1 ? '1er' : j} ${nomMois} ${annee}`;
}

const NUMBER_FR = new Intl.NumberFormat('fr-FR');

/** 24000 -> « 24 000 » (espace fine insécable). */
export function formatNombre(value: number): string {
  return NUMBER_FR.format(value);
}
