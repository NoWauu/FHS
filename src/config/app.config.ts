/**
 * Configuration de l'application, lue une seule fois depuis les variables d'environnement.
 * Tout réglage passe par ici : pas de process.env éparpillé dans le code.
 */
export type AppEnv = 'development' | 'production' | 'test';

export interface AppConfig {
  env: AppEnv;
  port: number;
  /** Relit les fichiers de content/ à chaque requête (pratique pour rédiger). */
  contentHotReload: boolean;
  /** Affiche dans les pages les sources marquées « aVerifier » dans sources.yaml. */
  showEditorialFlags: boolean;
}

/** Jeton d'injection Nest pour récupérer la configuration. */
export const APP_CONFIG = Symbol('APP_CONFIG');

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'oui'].includes(value.toLowerCase());
}

function parseEnv(value: string | undefined): AppEnv {
  if (value === 'production' || value === 'test') return value;
  return 'development';
}

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const appEnv = parseEnv(env.NODE_ENV);
  const isProd = appEnv === 'production';
  const port = Number.parseInt(env.PORT ?? '3000', 10);

  return {
    env: appEnv,
    port: Number.isFinite(port) ? port : 3000,
    contentHotReload: parseBool(env.CONTENT_HOT_RELOAD, !isProd),
    showEditorialFlags: parseBool(env.SHOW_EDITORIAL_FLAGS, !isProd),
  };
}
