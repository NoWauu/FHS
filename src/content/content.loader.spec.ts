import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONTENT_DIR } from '../config/paths';
import { ContentValidationError, loadContent } from './content.loader';

describe('loadContent', () => {
  it('charge le contenu réel du dossier sans erreur', () => {
    const contenu = loadContent(CONTENT_DIR, { showEditorialFlags: false });

    expect(contenu.chapitres.length).toBeGreaterThan(0);
    expect(contenu.sources.length).toBeGreaterThan(0);
    // La numérotation des sources suit l'ordre du fichier.
    expect(contenu.sources.map((s) => s.numero)).toEqual(contenu.sources.map((_, i) => i + 1));
    // Les chapitres sont triés par ordre.
    const ordres = contenu.chapitres.map((c) => c.ordre);
    expect(ordres).toEqual([...ordres].sort((a, b) => a - b));
  });

  describe('avec un contenu cassé', () => {
    let dossier: string;

    beforeEach(() => {
      dossier = mkdtempSync(join(tmpdir(), 'contenu-'));
      cpSync(CONTENT_DIR, dossier, { recursive: true });
    });
    afterEach(() => rmSync(dossier, { recursive: true, force: true }));

    it('liste toutes les erreurs, avec fichier et champ', () => {
      const chapitre = join(dossier, 'chapitres', '02-histoire.md');
      writeFileSync(
        chapitre,
        readFileSync(chapitre, 'utf8') + '\n\nCitation fantôme [@source-qui-n-existe-pas].\n',
      );
      writeFileSync(join(dossier, 'site.yaml'), 'titre: 42\n');

      let erreur: unknown;
      try {
        loadContent(dossier, { showEditorialFlags: false });
      } catch (e) {
        erreur = e;
      }

      expect(erreur).toBeInstanceOf(ContentValidationError);
      const issues = (erreur as ContentValidationError).issues;
      expect(issues.some((i) => i.fichier === 'site.yaml')).toBe(true);
      expect(
        issues.some(
          (i) =>
            i.fichier.includes('02-histoire.md') && i.message.includes('source-qui-n-existe-pas'),
        ),
      ).toBe(true);
    });

    it('signale un fichier manquant', () => {
      rmSync(join(dossier, 'donnees', 'chiffres.yaml'));
      expect(() => loadContent(dossier, { showEditorialFlags: false })).toThrow(/chiffres\.yaml/);
    });
  });
});
