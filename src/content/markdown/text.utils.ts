const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/** « Cour suprême d’Israël » -> « cour-supreme-d-israel » */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const NARROW_NBSP = ' ';
const NBSP = ' ';

/**
 * Espaces insécables de la typographie française :
 * fine avant « ; ! ? » et après « / avant », insécable avant « : ».
 * Ne touche qu'aux espaces déjà présentes : sans danger pour les URL et la syntaxe Markdown.
 */
export function frenchTypography(value: string): string {
  return value
    .replace(/ ([;!?])/g, `${NARROW_NBSP}$1`)
    .replace(/ :(?=\s|$)/g, `${NBSP}:`)
    .replace(/« /g, `«${NARROW_NBSP}`)
    .replace(/ »/g, `${NARROW_NBSP}»`);
}
