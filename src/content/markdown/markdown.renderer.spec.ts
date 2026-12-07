import { MarkdownRenderer, type CitableSource, type LinkableTerm } from './markdown.renderer';

function creerRenderer(showEditorialFlags = false) {
  const sources = new Map<string, CitableSource>([
    [
      'toi-2024',
      { id: 'toi-2024', numero: 1, titre: 'Article A', media: 'Times of Israel', aVerifier: false },
    ],
    [
      'ynet-2025',
      { id: 'ynet-2025', numero: 2, titre: 'Article B', media: 'Ynet', aVerifier: true },
    ],
  ]);
  const termes = new Map<string, LinkableTerm>([['yeshiva', { id: 'yeshiva', terme: 'Yeshiva' }]]);
  return new MarkdownRenderer({ sources, termes, showEditorialFlags });
}

describe('MarkdownRenderer', () => {
  it('transforme [@id] en appel de note numéroté vers la page des sources', () => {
    const erreurs: string[] = [];
    const html = creerRenderer().renderInline('Un fait [@toi-2024].', (m) => erreurs.push(m));

    expect(erreurs).toEqual([]);
    expect(html).toContain('href="/sources#source-toi-2024"');
    expect(html).toContain('data-source="toi-2024"');
    expect(html).toMatch(/>1<\/a>/);
  });

  it('regroupe plusieurs sources dans un même appel', () => {
    const html = creerRenderer().renderInline('Deux sources [@toi-2024; @ynet-2025].', () => {});
    expect(html.match(/data-source=/g)).toHaveLength(2);
  });

  it('signale une source inconnue sans planter le rendu', () => {
    const erreurs: string[] = [];
    const html = creerRenderer().renderInline('Oups [@inconnue].', (m) => erreurs.push(m));

    expect(erreurs).toHaveLength(1);
    expect(erreurs[0]).toContain('inconnue');
    expect(html).toContain('erreur-contenu');
  });

  it("ne marque les sources « à vérifier » qu'en mode rédaction", () => {
    const texte = 'Fait [@ynet-2025].';
    expect(creerRenderer(false).renderInline(texte, () => {})).not.toContain('cite--a-verifier');
    expect(creerRenderer(true).renderInline(texte, () => {})).toContain('cite--a-verifier');
  });

  it('relie [[terme]] et [[texte|id]] au lexique', () => {
    const erreurs: string[] = [];
    const renderer = creerRenderer();
    const simple = renderer.renderInline('Une [[yeshiva]].', (m) => erreurs.push(m));
    const libelle = renderer.renderInline('Des [[yeshivot|yeshiva]].', (m) => erreurs.push(m));

    expect(erreurs).toEqual([]);
    expect(simple).toContain('data-terme="yeshiva"');
    expect(libelle).toContain('>yeshivot</a>');
  });

  it('signale un terme absent du lexique', () => {
    const erreurs: string[] = [];
    creerRenderer().renderInline('Un [[kollel]].', (m) => erreurs.push(m));
    expect(erreurs).toHaveLength(1);
  });

  it('construit le sommaire et la liste des sources citées d’un document', () => {
    const doc = creerRenderer().renderDocument(
      '## Premier temps\n\nTexte [@ynet-2025].\n\n## Second temps\n\nTexte [@toi-2024] [@ynet-2025].',
      () => {},
    );

    expect(doc.toc.map((t) => t.titre)).toEqual(['Premier temps', 'Second temps']);
    expect(doc.html).toContain(`id="${doc.toc[0].id}"`);
    expect(doc.cites).toEqual(['ynet-2025', 'toi-2024']);
  });

  it('ouvre les liens externes dans un nouvel onglet', () => {
    const html = creerRenderer().renderInline('[site](https://example.org)', () => {});
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
