import { Marked, type Tokens, type RendererObject } from 'marked';
import { escapeHtml, frenchTypography, slugify } from './text.utils';

/** Ce que le moteur Markdown doit savoir d'une source pour l'afficher en appel de note. */
export interface CitableSource {
  id: string;
  numero: number;
  titre: string;
  media: string;
  aVerifier: boolean;
}

/** Ce que le moteur Markdown doit savoir d'un terme du lexique. */
export interface LinkableTerm {
  id: string;
  terme: string;
}

export interface MarkdownRendererOptions {
  sources: ReadonlyMap<string, CitableSource>;
  termes: ReadonlyMap<string, LinkableTerm>;
  /** Ajoute une classe CSS aux appels de note vers une source « à vérifier ». */
  showEditorialFlags: boolean;
}

export interface TocEntry {
  id: string;
  titre: string;
}

export interface RenderedDocument {
  html: string;
  /** Intertitres de niveau 2, pour le sommaire latéral des chapitres. */
  toc: TocEntry[];
  /** Identifiants des sources citées, dans l'ordre de première apparition. */
  cites: string[];
}

/** Fonction appelée pour signaler une erreur de contenu (source ou terme inconnu). */
export type ReportIssue = (message: string) => void;

/** État d'un rendu en cours : réinitialisé à chaque appel (le rendu est synchrone). */
interface RenderState {
  report: ReportIssue;
  toc: TocEntry[];
  cites: string[];
}

const CITE_PATTERN = /^\[@([a-z0-9-]+(?:\s*;\s*@[a-z0-9-]+)*)\]/;
const TERM_PATTERN = /^\[\[([^\]|]+)(?:\|([a-z0-9-]+))?\]\]/;

/**
 * Convertit le Markdown du dossier en HTML, avec deux syntaxes maison :
 *
 *  - `[@id-source]` ou `[@id1; @id2]` : appel de note vers content/donnees/sources.yaml
 *  - `[[terme]]` ou `[[texte affiché|id-terme]]` : lien vers content/donnees/lexique.yaml
 *
 * Une référence inconnue n'est jamais ignorée : elle est signalée via `report`,
 * ce qui fait échouer la validation du contenu avec le fichier et le champ fautifs.
 */
export class MarkdownRenderer {
  private readonly marked: Marked;
  private state: RenderState | null = null;

  constructor(private readonly options: MarkdownRendererOptions) {
    const self = this;
    // marked appelle ces fonctions avec `this` = son Renderer (qui porte `parser`) :
    // on garde donc des `function` classiques et on passe par `self` pour notre classe.
    const renderer: RendererObject = {
      heading(token) {
        return self.renderHeading(token, this.parser.parseInline(token.tokens));
      },
      link(token) {
        return self.renderLink(token, this.parser.parseInline(token.tokens));
      },
    };
    this.marked = new Marked({ gfm: true, breaks: false });
    this.marked.use({ extensions: [this.citationExtension(), this.termExtension()], renderer });
  }

  /** Paragraphes complets (chapitres, longs textes). */
  renderBlock(src: string, report: ReportIssue): string {
    return this.renderDocument(src, report).html;
  }

  /** Une phrase ou un court texte, sans <p> englobant. */
  renderInline(src: string, report: ReportIssue): string {
    return this.withState(report, () => this.marked.parseInline(frenchTypography(src)) as string)
      .result;
  }

  /** Document complet : HTML + sommaire + sources citées. */
  renderDocument(src: string, report: ReportIssue): RenderedDocument {
    const { result, state } = this.withState(
      report,
      () => this.marked.parse(frenchTypography(src)) as string,
    );
    return { html: result, toc: state.toc, cites: state.cites };
  }

  private withState<T>(report: ReportIssue, fn: () => T): { result: T; state: RenderState } {
    const state: RenderState = { report, toc: [], cites: [] };
    this.state = state;
    try {
      return { result: fn(), state };
    } finally {
      this.state = null;
    }
  }

  private get current(): RenderState {
    if (!this.state) throw new Error('MarkdownRenderer utilisé hors d’un rendu');
    return this.state;
  }

  private citationExtension() {
    return {
      name: 'citation',
      level: 'inline' as const,
      start: (src: string) => {
        const index = src.indexOf('[@');
        return index === -1 ? undefined : index;
      },
      tokenizer: (src: string) => {
        const match = CITE_PATTERN.exec(src);
        if (!match) return undefined;
        const ids = match[1].split(';').map((part) => part.trim().replace(/^@/, ''));
        return { type: 'citation', raw: match[0], ids };
      },
      renderer: (token: Tokens.Generic) => this.renderCitation(token.ids as string[]),
    };
  }

  private termExtension() {
    return {
      name: 'terme',
      level: 'inline' as const,
      start: (src: string) => {
        const index = src.indexOf('[[');
        return index === -1 ? undefined : index;
      },
      tokenizer: (src: string) => {
        const match = TERM_PATTERN.exec(src);
        if (!match) return undefined;
        const label = match[1].trim();
        return { type: 'terme', raw: match[0], label, id: match[2] ?? slugify(label) };
      },
      renderer: (token: Tokens.Generic) =>
        this.renderTerm(token.label as string, token.id as string),
    };
  }

  private renderCitation(ids: string[]): string {
    const links = ids.map((id) => {
      const source = this.options.sources.get(id);
      if (!source) {
        this.current.report(
          `source inconnue « ${id} » : ajoutez-la dans content/donnees/sources.yaml ou corrigez l’identifiant`,
        );
        return `<mark class="erreur-contenu">[@${escapeHtml(id)}]</mark>`;
      }
      if (!this.current.cites.includes(id)) this.current.cites.push(id);
      const flagged = source.aVerifier && this.options.showEditorialFlags;
      const classes = flagged ? 'cite cite--a-verifier' : 'cite';
      const label = `Source ${source.numero} : ${source.titre} (${source.media})`;
      return `<a class="${classes}" href="/sources#source-${source.id}" data-source="${source.id}" aria-label="${escapeHtml(label)}">${source.numero}</a>`;
    });
    return `<span class="cites">${links.join('<span class="cites__sep">, </span>')}</span>`;
  }

  private renderTerm(label: string, id: string): string {
    const term = this.options.termes.get(id);
    if (!term) {
      this.current.report(
        `terme inconnu « ${id} » : ajoutez-le dans content/donnees/lexique.yaml ou écrivez [[${label}|id-du-terme]]`,
      );
      return `<mark class="erreur-contenu">${escapeHtml(label)}</mark>`;
    }
    return `<a class="terme" href="/#terme-${term.id}" data-terme="${term.id}">${escapeHtml(label)}</a>`;
  }

  private renderHeading(token: Tokens.Heading, inner: string): string {
    if (token.depth !== 2) return `<h${token.depth}>${inner}</h${token.depth}>\n`;

    const titre = token.text.replace(/\[@[^\]]*\]/g, '').trim();
    const id = slugify(titre);
    this.current.toc.push({ id, titre });
    return `<h2 id="${id}">${inner}</h2>\n`;
  }

  /** Les liens externes s'ouvrent dans un nouvel onglet, sans transmettre le référent. */
  private renderLink(token: Tokens.Link, inner: string): string {
    const href = escapeHtml(token.href);
    const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
    const external = /^https?:\/\//.test(token.href);
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}"${title}${attrs}>${inner}</a>`;
  }
}
