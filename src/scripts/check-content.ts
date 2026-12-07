/**
 * Vérifie tout le dossier content/ sans démarrer le serveur.
 * Usage : npm run check:content
 */
import { CONTENT_DIR } from '../config/paths';
import { ContentValidationError, loadContent } from '../content/content.loader';

try {
  const content = loadContent(CONTENT_DIR, { showEditorialFlags: true });
  const aVerifier = content.sources.filter((s) => s.aVerifier);
  console.log(
    `✔ content/ valide : ${content.chapitres.length} chapitres, ${content.sources.length} sources, ` +
      `${content.frise.evenements.length} événements, ${content.lexique.termes.length} termes.`,
  );
  if (aVerifier.length > 0) {
    console.log(`\n⚠ ${aVerifier.length} source(s) marquée(s) « aVerifier » :`);
    for (const s of aVerifier) console.log(`  [${s.numero}] ${s.id} : ${s.note ?? s.titre}`);
  }
} catch (error) {
  if (error instanceof ContentValidationError) {
    console.error(`✘ ${error.message}`);
    process.exit(1);
  }
  throw error;
}
