import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { loadAppConfig } from '../src/config/app.config';
import { CONTENT_DIR } from '../src/config/paths';
import { configureApp } from '../src/configure-app';
import { loadContent } from '../src/content/content.loader';

/**
 * Rend chaque page comme le ferait le vrai serveur. Les gabarits Nunjucks tournent
 * avec throwOnUndefined hors production : une variable manquante fait échouer ces tests.
 */
describe('Site (e2e)', () => {
  let app: NestExpressApplication;
  const contenu = loadContent(CONTENT_DIR, { showEditorialFlags: true });

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app, loadAppConfig());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("rend l'accueil avec toutes les sections du menu", async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    expect(res.headers['content-type']).toMatch(/html/);
    for (const lien of contenu.site.navigation) {
      expect(res.text).toContain(`id="${lien.ancre}"`);
    }
    expect(res.text).toContain('id="donnees-client"');
  });

  it("dessine l'hémicycle complet et le drapeau de repli dans le HTML (lisibles sans JavaScript)", async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    const sieges = res.text.match(/<circle class="siege /g) ?? [];
    expect(sieges).toHaveLength(contenu.maintenant.knesset.sieges);
    for (const bloc of contenu.maintenant.knesset.blocs) {
      expect(res.text.match(new RegExp(`data-bloc="${bloc.id}" cx=`, 'g'))).toHaveLength(bloc.sieges);
    }
    expect(res.text).toContain('data-tissu-toile');
    expect(res.text).toContain('tissu__drapeau-fixe');
    expect(res.text.match(/data-etape-tissu/g)).toHaveLength(contenu.controverse.tissu.etapes.length);
  });

  it('tamponne les étapes de la frise qui ont un tampon', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    const tampons = contenu.frise.evenements.filter((e) => e.tampon);
    expect(res.text.match(/class="etape__tampon"/g)).toHaveLength(tampons.length);
  });

  it.each(contenu.chapitres.map((c) => [c.slug, c.titre]))(
    'rend le chapitre « %s »',
    async (slug) => {
      const res = await request(app.getHttpServer()).get(`/dossier/${slug}`).expect(200);
      expect(res.text).toContain('data-chapitre-texte');
      expect(res.text).not.toContain('erreur-contenu');
    },
  );

  it('rend la page des sources avec chaque source', async () => {
    const res = await request(app.getHttpServer()).get('/sources').expect(200);
    for (const source of contenu.sources) {
      expect(res.text).toContain(`id="source-${source.id}"`);
    }
  });

  it('renvoie une page 404 lisible pour un chapitre inconnu', async () => {
    const res = await request(app.getHttpServer())
      .get('/dossier/chapitre-inconnu')
      .set('Accept', 'text/html')
      .expect(404);
    expect(res.text).toContain('<html');
  });

  it('expose le contenu brut sur /__debug/content hors production', async () => {
    const res = await request(app.getHttpServer()).get('/__debug/content').expect(200);
    expect(res.body.contenu.chapitres).toHaveLength(contenu.chapitres.length);
  });

  it('sert les fichiers statiques (CSS compilée et JavaScript)', async () => {
    await request(app.getHttpServer()).get('/js/main.js').expect(200);
    await request(app.getHttpServer()).get('/css/site.css').expect(200);
  });
});
