import { resolve } from 'node:path';

/**
 * Chemins absolus du projet.
 * Ce fichier vit dans src/config (ou dist/config une fois compilé) :
 * la racine du projet est donc toujours deux niveaux au-dessus.
 */
export const ROOT_DIR = resolve(__dirname, '..', '..');
export const VIEWS_DIR = resolve(ROOT_DIR, 'views');
export const PUBLIC_DIR = resolve(ROOT_DIR, 'public');
export const CONTENT_DIR = resolve(ROOT_DIR, 'content');
